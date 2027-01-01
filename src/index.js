function withSecurityHeaders(response) {
    const headers = new Headers(response.headers);

    headers.set(
        "Content-Security-Policy",
        "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; font-src 'self'; upgrade-insecure-requests"
    );
    headers.set("Strict-Transport-Security", "max-age=31536000");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()"
    );

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
    });
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);

        // Serve images/files from R2
        if (url.pathname.startsWith("/assets/")) {
            const key = url.pathname.slice(1);

            const object = await env.PORTFOLIO.get(key);

            if (!object) {
                return withSecurityHeaders(new Response("File not found", {
                    status: 404
                }));
            }

            const headers = new Headers();

            object.writeHttpMetadata(headers);
            headers.set("etag", object.httpEtag);

            return withSecurityHeaders(new Response(object.body, {
                headers
            }));
        }

        // Gallery API
        if (url.pathname === "/api/gallery") {
            try {
                const categories = [
                    "aviation",
                    "street",
                    "concert",
                    "film",
                    "other"
                ];

                const images = [];

                for (const category of categories) {
                    const result = await env.PORTFOLIO.list({
                        prefix: `assets/${category}/`
                    });

                    for (const object of result.objects) {
                        const fileName = object.key.split("/").pop();

                        // Only images
                        if (!/\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
                            continue;
                        }

                        // Don't add preview images as separate gallery photos
                        if (/-preview\.jpg$/i.test(fileName)) {
                            continue;
                        }

                        const dot = fileName.lastIndexOf(".");
                        const baseName = fileName.substring(0, dot);

                        const previewKey =
                            `assets/.previews/${category}/${baseName}-preview.jpg`;

                        images.push({
                            category,
                            src: `/${object.key}`,
                            previewSrc: `/${previewKey}`
                        });
                    }
                }

                return withSecurityHeaders(new Response(JSON.stringify(images), {
                    headers: {
                        "Content-Type": "application/json",
                        "Cache-Control": "public, max-age=300"
                    }
                }));

            } catch (error) {
                return withSecurityHeaders(new Response(
                    JSON.stringify({
                        error: error.message
                    }),
                    {
                        status: 500,
                        headers: {
                            "Content-Type": "application/json"
                        }
                    }
                ));
            }
        }

        // Serve public website from GitHub
        return withSecurityHeaders(await env.ASSETS.fetch(request));
    }
};
