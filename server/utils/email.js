const nodemailer = require("nodemailer");
const dotenv = require("dotenv");
dotenv.config();

const transporter = nodemailer.createTransport({
  service: " gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

exports.sendBookingEvent = async (userEmail, userName, eventTitle) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: userEmail,
      subject: `booking confrimed:${eventTitle}`,
      text: `your booking for the event is confimed ${eventTitle}`,
    };

    await transporter.sendMail(mailOptions);
    console.log("email sent succesfull to", userEmail);
  } catch (error) {
    console.log("error sending otp email:", error);
  }
};

exports.sendOtpEmail = async (userEmail, otp, type) => {
  try {
    const title =
      type === "account_verification" ?
        "Verify Your Account"
      : "eventers booking verification";
    const msg =
      type === "account_verification" ?
        "please use the following otp to verify new event Eventers account "
      : "please use the following otp to verify and confirm your event booking.";

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: userEmail,
      subject: "your otp code",
      text: `your otp code is ${otp}`,
    };

    await transporter.sendMail(mailOptions);
    console.log(`otp email sent to ${userEmail} for ${type}`);
  } catch (error) {
    console.log("error sending otp email:", error);
  }
};

// module.exports = { sendBookingEvent, sendOtpEmail };
