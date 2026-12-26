export async function onRequestPost({ request, env }) {
  try {
    if (!env.MEDIA_DB) {
      return Response.json(
        { error: "MEDIA_DB binding is missing in Cloudflare Pages Settings -> Bindings." },
        { status: 500 }
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let bytes;
    let mimeType = "application/octet-stream";

    if (
      contentType.includes("multipart/form-data") ||
      contentType.includes("application/x-www-form-urlencoded")
    ) {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!file || typeof file === "string") {
        return Response.json({ error: "No file provided" }, { status: 400 });
      }

      bytes = new Uint8Array(await file.arrayBuffer());
      mimeType = file.type || mimeType;
    } else if (contentType.includes("application/json")) {
      const body = await request.json();
      if (!body || (!body.data && !body.file)) {
        return Response.json({ error: "Invalid JSON upload payload" }, { status: 400 });
      }

      const dataUrl = body.data || body.file;
      const match = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        const base64Data = match[2];
        const id = crypto.randomUUID();
        await env.MEDIA_DB.prepare(
          "INSERT INTO media (id, mime_type, data, created_at) VALUES (?, ?, ?, ?)"
        )
          .bind(id, mimeType, base64Data, Date.now())
          .run();

        return Response.json({ id, url: `/api/media/${id}` });
      }

      return Response.json({ error: "JSON upload must contain a base64 data URL" }, { status: 400 });
    } else {
      // Raw binary upload (e.g., Content-Type: image/jpeg, image/png, image/webp)
      bytes = new Uint8Array(await request.arrayBuffer());
      mimeType = contentType.split(";")[0].trim() || mimeType;
    }

    if (!bytes || bytes.length === 0) {
      return Response.json({ error: "Uploaded file is empty" }, { status: 400 });
    }

    // Keep files under ~1.5 MB for D1 + free Worker CPU/memory limits
    const maxBytes = 1.5 * 1024 * 1024;
    if (bytes.length > maxBytes) {
      return Response.json(
        { error: "File too large. Compress images under 1.5 MB before uploading." },
        { status: 413 }
      );
    }

    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);

    const id = crypto.randomUUID();

    await env.MEDIA_DB.prepare(
      "INSERT INTO media (id, mime_type, data, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(id, mimeType, base64, Date.now())
      .run();

    return Response.json({
      id,
      url: `/api/media/${id}`,
    });
  } catch (err) {
    return Response.json({ error: err.message || "Upload failed" }, { status: 500 });
  }
}
