import { deny } from "../../../lib/auth";
import OpenAI from "openai";
export async function POST(req: Request) {
  const denied = await deny(req);
  if (denied) return denied;
  try {
    if (
      req.headers.get("x-pilot") !== "1" ||
      Number(req.headers.get("content-length") || Infinity) > 24100000
    )
      throw Error();
    const f = (await req.formData()).get("audio");
    if (!(f instanceof File) || f.size > 24000000) throw Error();
    const b = Buffer.from(await f.slice(0, 12).arrayBuffer()),
      s = b.toString("latin1");
    if (!(
      (/\.wav$/i.test(f.name) && s.startsWith("RIFF") && s.endsWith("WAVE")) ||
      (/\.mp3$/i.test(f.name) &&
        (s.startsWith("ID3") || (b[0] === 255 && (b[1] & 224) === 224))) ||
      (/\.m4a$/i.test(f.name) && s.slice(4, 8) === "ftyp")
    ))
      throw Error();
    return Response.json(
      await new OpenAI().audio.transcriptions.create({
        file: f,
        model: "whisper-1",
      }),
    );
  } catch {
    return Response.json(
      {
        error:
          "Transcription failed. Check audio format, size and provider access.",
      },
      { status: 422 },
    );
  }
}
