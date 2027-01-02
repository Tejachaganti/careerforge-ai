const { Resend } = require("resend");

class EmailService {
  getClient() {
    if (!process.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not configured");
    }
    return new Resend(process.env.RESEND_API_KEY);
  }

  async sendEmail({ to, subject, html }) {
    try {
      const resend = this.getClient();
      const response = await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
      });

      return response;
    } catch (error) {
      console.error("Email Service Error:", error?.message || error);
      throw error;
    }
  }
}

module.exports = new EmailService();