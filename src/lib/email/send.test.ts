import { afterEach, describe, expect, it, vi } from "vitest";
import { sendEmail } from "./send";

const email = { to: "ada@example.com", subject: "Hi", html: "<p>Hi</p>", text: "Hi", attachments: [{ filename: "a.pdf", content: new Uint8Array([37, 80]) }] };

afterEach(() => vi.unstubAllEnvs());

describe("sendEmail", () => {
  it("skips without an API key and never calls the network", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetcher = vi.fn();
    expect(await sendEmail(email, fetcher)).toEqual({ status: "skipped" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("posts to Resend with the key and base64 attachments", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "Jeje <tickets@jeje.example>");
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    expect(await sendEmail(email, fetcher)).toEqual({ status: "sent", id: "em_1" });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers.Authorization).toBe("Bearer re_test");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ from: "Jeje <tickets@jeje.example>", to: ["ada@example.com"], subject: "Hi" });
    expect(body.attachments).toEqual([{ filename: "a.pdf", content: "JVA=" }]);
  });

  it("reports failures instead of throwing", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const bad = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "invalid from" }), { status: 422 }));
    expect(await sendEmail(email, bad)).toEqual({ status: "failed", error: "422 invalid from" });
    const down = vi.fn().mockRejectedValue(new Error("network down"));
    expect(await sendEmail(email, down)).toEqual({ status: "failed", error: "network down" });
  });
});
