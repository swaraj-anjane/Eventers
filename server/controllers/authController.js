const bcrypt = require("bcryptjs");
const { sendOtpEmail } = require("../utils/email");
const Otp = require("../models/Otp");
const User = require("../models/User");
const jwt = require("jsonwebtoken");

const genrateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

// register user

exports.registerUser = async (req, res) => {
  const { name, email, password } = req.body;

  let userExists = await User.findOne({ email });
  if (userExists) {
    return res.status(400).json({ error: "user already exist" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  try {
    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role: "user",
      isVerified: false,
    });
    // await user.save();

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(`otp for ${email}:${otpCode}`);
    await Otp.create({
      email,
      otp: otpCode,
      action: "account_verification",
    });

    await sendOtpEmail(email, otpCode, "account_verification");

    res
      .status(200)
      .json({ message: "user register succesfully", email: newUser.email });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// login user

exports.loginUser = async (req, res) => {
  const { email, password } = req.body;

  let user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({ error: "invalid creadential" });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({ error: "invalid creadential" });
  }

  if (!user.isVerified && user.role === "user") {
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    await Otp.deleteMany({ email, action: "account_verification" });
    await Otp.create({ email, otp: otpCode, action: "account_verification" });
    await sendOtpEmail(email, otpCode, "account_verification");

    return res
      .status(400)
      .json({ error: "user are not verified, please check your email" });
  }

  return res.status(200).json({
    message: " login succesfull",
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: genrateToken(user._id, user.role),
  });
};

//veirfy otp

exports.verifyOtp = async (req, res) => {
  const { otp, email } = req.body;

  // logs used for debugging

  // console.log("Received Email:", email);
  // console.log("Received OTP:", otp);
  // const allOtps = await Otp.find({ email });
  // console.log("Database OTP Records:", allOtps);

  const otpRecord = await Otp.findOne({
    email,
    otp,
    action: "account_verification",
  });

  if (!otpRecord) {
    return res.status(400).json({ error: "envalid or expired otp" });
  }

  const updateUser = await User.findOneAndUpdate(
    { email },
    { isVerified: true },
    { new: true },
  );

  if (!updateUser) {
    return res.status(404).json({
      error: "User not found",
    });
  }

  await Otp.deleteMany({ email, action: "account_verification" });
  res.json({
    message: "Account verification are successfull, now you can login now",
    _id: updateUser._id,
    name: updateUser.name,
    email: updateUser.email,
    role: updateUser.role,
    token: genrateToken(updateUser._id, updateUser.role),
  });
};
