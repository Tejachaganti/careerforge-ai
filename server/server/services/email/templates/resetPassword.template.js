function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const resetPasswordTemplate = ({ name, resetLink }) => {
  const safeName = escapeHtml(String(name || "").trim() || "there");
  const safeResetLink = escapeHtml(String(resetLink || "").trim());

  return `
  <!DOCTYPE html>
  <html>
  <head>
      <meta charset="UTF-8">
      <title>Reset Password</title>
  </head>

  <body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
              <td align="center">

                  <table width="600" cellpadding="40" cellspacing="0"
                         style="background:#ffffff;margin:40px auto;border-radius:10px;">

                      <tr>
                          <td>

                              <h2 style="margin-top:0;color:#2563eb;">
                                  CareerForge AI
                              </h2>

                              <p>Hi <strong>${safeName}</strong>,</p>

                              <p>
                                  We received a request to reset your password.
                              </p>

                              <p>
                                  Click the button below to create a new password.
                              </p>

                              <p style="text-align:center;margin:35px 0;">

                                  <a href="${safeResetLink}"
                                     style="
                                        background:#2563eb;
                                        color:white;
                                        text-decoration:none;
                                        padding:14px 28px;
                                        border-radius:8px;
                                        display:inline-block;
                                        font-weight:bold;
                                     ">
                                      Reset Password
                                  </a>

                              </p>

                              <p>
                                  This link will expire in
                                  <strong>15 minutes</strong>.
                              </p>

                              <p>
                                  If you didn't request this password reset,
                                  you can safely ignore this email.
                              </p>

                              <hr>

                              <p style="font-size:12px;color:#777;">
                                  © CareerForge AI
                              </p>

                          </td>
                      </tr>

                  </table>

              </td>
          </tr>
      </table>
  </body>
  </html>
  `;
};

module.exports = resetPasswordTemplate;