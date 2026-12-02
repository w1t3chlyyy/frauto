import { NextResponse } from "next/server";
export const h = (fn: (req: Request) => Promise<any>) => async (req: Request) => {
  try { return NextResponse.json(await fn(req)); }
  catch (e: any) { return NextResponse.json({ error: e.message || "Ошибка" }, { status: 500 }); }
};
