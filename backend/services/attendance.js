import twilio from "twilio";

export function verifyClient() {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_VERIFY_SERVICE_SID } =
    process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_VERIFY_SERVICE_SID) {
    const error = new Error(
      "Phone OTP is not configured. Add Twilio Verify credentials to backend/.env.",
    );
    error.status = 503;
    throw error;
  }
  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN).verify.v2.services(
    TWILIO_VERIFY_SERVICE_SID,
  );
}

export async function sendPhoneOtp(phone) {
  return verifyClient().verifications.create({
    to: `+91${phone}`,
    channel: "sms",
  });
}

export async function checkPhoneOtp(phone, code) {
  const result = await verifyClient().verificationChecks.create({
    to: `+91${phone}`,
    code,
  });
  return result.status === "approved";
}
