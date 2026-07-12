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
  const dbId = process.env.NOTION_STATUS_DB_ID;
  if (!token || !dbId) return NextResponse.json(FALLBACK);

  try {
    const res = await fetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sorts: [{ timestamp: "last_edited_time", direction: "descending" }],
        page_size: 1,
      }),
      // Notion is hit at most ~once a minute, no matter the traffic.
      next: { revalidate: 60 },
    });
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
