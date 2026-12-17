import source from "../../../../service-usage.json";
import { prepare } from "../../../lib/validation";

export function GET() {
  try {
    return Response.json(prepare(source));
  } catch (error) {
    console.error("Usage validation failed", error);
    return Response.json({ error: "Usage data unavailable" }, { status: 500 });
  }
}
