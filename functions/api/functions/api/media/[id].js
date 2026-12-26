export async function onRequestGet({ params, env }) {
  try {
    const { id } = params;

    const row = await env.MEDIA_DB.prepare(
      "SELECT mime_type, data FROM media WHERE id = ?"
    )
      .bind(id)
      .first();

    if (!row) {
      return new Response("Not found", { status: 404 });
    }

    const binary = atob(row.data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return new Response(bytes, {
      headers: {
        "Content-Type": row.mime_type,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    return new Response("Error loading media", { status: 500 });
  }
}
