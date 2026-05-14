import { exportCurrentHealthRecord } from "../../src/server/health-record";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const exportJson = await exportCurrentHealthRecord();
    const generatedAt = exportJson.generatedAt.replace(/[:.]/g, "-");

    return new Response(JSON.stringify(exportJson, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="medora-health-record-${generatedAt}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to export the current health record.",
      },
      { status: 401 }
    );
  }
}
