export default async (req: Request) => {
  const CONTACT_EMAIL = Netlify.env.get("CONTACT_EMAIL") || "RestedMindMedia@proton.me";

  let payload: {
    form_name: string;
    data: Record<string, string>;
    created_at: string;
  };

  try {
    const body = await req.json();
    payload = body.payload;
  } catch {
    return new Response("Invalid payload", { status: 400 });
  }

  if (!payload || !payload.data) {
    return new Response("No form data", { status: 400 });
  }

  const { name, email, industry, message } = payload.data;

  const subject = `New contact from ${name || "someone"} — RestedMind Media`;
  const textBody = [
    `New form submission from RestedMind Media website`,
    ``,
    `Name: ${name || "N/A"}`,
    `Email: ${email || "N/A"}`,
    `Industry: ${industry || "N/A"}`,
    ``,
    `Message:`,
    message || "(no message)",
    ``,
    `---`,
    `Submitted at: ${payload.created_at || new Date().toISOString()}`,
    `Form: ${payload.form_name || "contact"}`,
  ].join("\n");

  // Forward the submission via email using FormSubmit.co service
  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${CONTACT_EMAIL}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: name || "Website Visitor",
          email: email || "noreply@restedmindmedia.com",
          message: textBody,
          _subject: subject,
          _template: "table",
        }),
      }
    );

    if (!response.ok) {
      console.error("FormSubmit.co error:", response.status, await response.text());
    }
  } catch (err) {
    console.error("Email forwarding error:", err);
  }

  return new Response("OK");
};
