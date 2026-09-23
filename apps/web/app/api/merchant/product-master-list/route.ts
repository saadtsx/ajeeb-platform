import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/get-session";
import {
  buildMasterListWorkbook,
  masterListFileName,
  workbookToBuffer,
} from "@/lib/products/master-list-export";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getProductMasterListForExport } from "@/server/queries/product-master-export";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "merchant" && session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return NextResponse.json(
      { error: "No store linked to your account" },
      { status: 404 }
    );
  }

  try {
    // Shared catalog for onboarding — not scoped to this merchant's prices.
    const rows = await getProductMasterListForExport();
    const workbook = buildMasterListWorkbook(rows);
    const buffer = workbookToBuffer(workbook);
    const filename = masterListFileName(merchant.business_name);
    const asciiName = filename.replace(/[^\x20-\x7E]/g, "_");
    const body = new Uint8Array(buffer);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("product-master-list export failed", error);
    return NextResponse.json(
      { error: "Could not generate master list" },
      { status: 500 }
    );
  }
}
