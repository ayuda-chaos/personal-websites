import { NextResponse } from "next/server";
import { NOW } from "@/lib/content";

// Live status from a small Notion database ("Site Status"): the most recently
// edited row wins. Missing env vars or any Notion error falls back to the
// static NOW copy — the site never shows a broken corner.

type LiveStatus = {
  status: string;
  detail: string;
  updatedAt: string | null; // ISO from Notion's last_edited_time
  source: "notion" | "fallback";
};

const FALLBACK: LiveStatus = {
  status: NOW.status,
  detail: NOW.detail,
  updatedAt: null,
  source: "fallback",
};

// Notion rich-text array → plain string.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function plain(rt: any): string {
  if (!Array.isArray(rt)) return "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rt.map((t: any) => t?.plain_text ?? "").join("");
}

export async function GET() {
  const token = process.env.NOTION_TOKEN;
  const configuredId = process.env.NOTION_STATUS_DATA_SOURCE_ID ?? process.env.NOTION_STATUS_DB_ID;
  if (!token || !configuredId) return NextResponse.json(FALLBACK);

  try {
    const headers = {
      Authorization: `Bearer ${token}`,
      "Notion-Version": "2026-03-11",
      "Content-Type": "application/json",
    };
    const query = (dataSourceId: string) =>
      fetch(`https://api.notion.com/v1/data_sources/${dataSourceId}/query`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          sorts: [{ timestamp: "last_edited_time", direction: "descending" }],
          page_size: 1,
        }),
        signal: AbortSignal.timeout(4500),
        // Notion is hit at most ~once a minute, no matter the traffic.
        next: { revalidate: 60 },
      });

    // NOTION_STATUS_DB_ID remains supported: current Notion databases expose
    // their child data sources, while the newer env var can point directly at
    // one. Most personal databases have a single data source.
    let res = await query(configuredId);
    if (!res.ok && !process.env.NOTION_STATUS_DATA_SOURCE_ID) {
      const database = await fetch(`https://api.notion.com/v1/databases/${configuredId}`, {
        headers,
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 3600 },
      });
      if (database.ok) {
        const data = (await database.json()) as { data_sources?: { id?: string }[] };
        const dataSourceId = data.data_sources?.[0]?.id;
        if (dataSourceId) res = await query(dataSourceId);
      }
    }
    if (!res.ok) return NextResponse.json(FALLBACK);

    const data = await res.json();
    const page = data?.results?.[0];
    if (!page) return NextResponse.json(FALLBACK);

    // Title property = Status; any rich_text property named "Detail" = detail.
    const props = page.properties ?? {};
    let status = "";
    let detail = "";
    for (const key of Object.keys(props)) {
      const p = props[key];
      if (p?.type === "title") status = plain(p.title);
      if (p?.type === "rich_text" && key.toLowerCase() === "detail") detail = plain(p.rich_text);
    }
    if (!status) return NextResponse.json(FALLBACK);

    const body: LiveStatus = {
      status,
      detail: detail || NOW.detail,
      updatedAt: page.last_edited_time ?? null,
      source: "notion",
    };
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(FALLBACK);
  }
}
