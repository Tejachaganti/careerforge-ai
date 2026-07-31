const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

class EmailService {
  async sendEmail({ to, subject, html }) {
    try {
      const response = await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
      });

      console.log("Resend Response:", response);

      return response;
    } catch (error) {
      console.error("Email Service Error:", error);
      throw error;
    }
  }
}

module.exports = new EmailService();