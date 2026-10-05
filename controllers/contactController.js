import transporter from "../config/mail.js";
import sendRes from "../utils/sendRes.js";

export const sendContactEmail = async (req, res) => {
try {
const { name, email, phone, service, message } = req.body;


if (!name?.trim() || !email?.trim() || !message?.trim()) {
  return sendRes(res, 400, false, "Name, email, and message are required fields.");
}

const cleanName = name.trim();
const cleanEmail = email.trim();
const cleanPhone = phone?.trim() || "Not provided";
const cleanService = service?.trim() || "Not selected";
const cleanMessage = message.trim();

const adminEmail = process.env.ADMIN_EMAIL;

if (!adminEmail) {
  return sendRes(res, 500, false, "Admin email is not configured.");
}

await transporter.sendMail({
  from: `"Digital Growth Partner Website" <${process.env.SMTP_USER}>`,
  to: adminEmail,
  replyTo: cleanEmail,
  subject: `New Contact Enquiry from ${cleanName}`,
  text: [
    `New contact enquiry received.`,
    ``,
    `Name: ${cleanName}`,
    `Email: ${cleanEmail}`,
    `Phone: ${cleanPhone}`,
    `Service: ${cleanService}`,
    ``,
    `Message:`,
    cleanMessage,
  ].join("\n"),
  html: `
    <div style="margin:0;padding:30px;background:#f5f5f5;font-family:Arial,sans-serif;">
      <div style="max-width:650px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #eeeeee;">
        <div style="padding:25px 30px;background:#000329;">
          <h2 style="margin:0;color:#ff7900;font-size:24px;">
            New Contact Enquiry
          </h2>
          <p style="margin:8px 0 0;color:#ffffff;">
            Digital Growth Partner website
          </p>
        </div>

        <div style="padding:30px;">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="padding:12px 0;font-weight:bold;width:130px;">Name</td>
              <td style="padding:12px 0;">${cleanName}</td>
            </tr>
            <tr>
              <td style="padding:12px 0;font-weight:bold;">Email</td>
              <td style="padding:12px 0;">${cleanEmail}</td>
            </tr>
            <tr>
              <td style="padding:12px 0;font-weight:bold;">Phone</td>
              <td style="padding:12px 0;">${cleanPhone}</td>
            </tr>
            <tr>
              <td style="padding:12px 0;font-weight:bold;">Service</td>
              <td style="padding:12px 0;">${cleanService}</td>
            </tr>
          </table>

          <div style="margin-top:25px;">
            <h3 style="margin:0 0 10px;">Message</h3>
            <div style="padding:18px;background:#f8f8f8;border-radius:8px;line-height:1.7;white-space:pre-wrap;">
              ${cleanMessage.replace(/\n/g, "<br />")}
            </div>
          </div>
        </div>

        <div style="padding:18px 30px;background:#f8f8f8;color:#777;font-size:13px;">
          This message was sent from the Digital Growth Partner contact form.
        </div>
      </div>
    </div>
  `,
});

return sendRes(res, 200, true, "Your message has been sent successfully. We will get back to you soon.");


} catch (error) {
console.error("Contact email error:", error);


return sendRes(res, 500, false, "Unable to send your message right now. Please try again later.");


}
};

