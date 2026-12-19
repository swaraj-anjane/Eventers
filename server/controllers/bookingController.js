const { sendOtpEmail, sendBookingEvent } = require("../utils/email");
const Otp = require("../models/Otp");
const Booking = require("../models/BookingModel");
const Event = require("../models/EventModel");

const genrateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

exports.sendBookingOtp = async (req, res) => {
  const otp = genrateOtp();
  await Otp.findOneAndDelete({
    email: req.user.email,
    action: "event_booking",
  });
  await Otp.create({
    email: req.user.email,
    otp: otp,
    action: "event_booking",
  });
  await sendOtpEmail(req.user.email, otp, "event_booking");
  res.json({ message: "otp send to email" });
};

exports.bookEvent = async (req, res) => {
  const { eventId, otp } = req.body;

  const otpRecord = await Otp.findOne({
    email: req.user.email,
    otp,
    action: "event_booking",
  });
  if (!otpRecord) {
    return res.status(400).json({ error: "invalid or expired otp" });
  }
  const event = await Event.findById(eventId);

  if (!event) {
    return res.status(400).json({ error: "Event not found" });
  }
  if (event.totalSeats <= 0) {
    return res.status(400).json({ error: "no seats available" });
  }

  const existingBooking = await Booking.findOne({
    userId: req.user._id,
    eventId: eventId,
  });
  if (existingBooking) {
    return res.status(400).json({ error: "you already booking this Event" });
  }

  const booking = await Booking.create({
    userId: req.user._id,
    eventId: eventId,
    status: "pending",
    paymentStatus: "non_paid",
    amount: event.ticketPrice,
  });
  await Otp.deleteMany({ email: req.user.email, action: "event_booking" });
  //   await sendBookingEmail(req.user.email,Event.title,booking._id);
  res.status(201).json({ message: "booking created, please check you email" });
};

exports.confirmBooking = async (req, res) => {
  const paymentStatus = req.body.paymentStatus;

  if (!["paid", "non_paid"].includes(paymentStatus)) {
    return res.status(400).json({ error: "invalid payment status" });
  }

  // const booking = await Booking.findById(req.params.id).populate("eventId");
  const booking = await Booking.findById(req.params.id)
    .populate("eventId")
    .populate("userId");
  if (!booking) {
    return res.status(404).json({ error: "booking not found" });
  }

  if (booking.status === "confirmed") {
    return res.status(400).json({ error: "booking is already confirmed" });
  }
  const event = await Event.findById(booking.eventId._id);
  if (!event) {
    return res.status(404).json({ error: "event not found" });
  }

  if (event.totalSeats <= 0) {
    return res.status(400).json({ error: "no seats available" });
  }

  booking.status = "confirmed";
  if (paymentStatus) {
    booking.paymentStatus = paymentStatus;
  }
  await booking.save();

  event.totalSeats -= 1;
  await event.save();
  // await sendBookingEvent(req.user.email, event.title, booking._id);
  await sendBookingEvent(booking.userId.email, event.title, booking._id);
  res.json({ message: "booking confirmed" });
};

exports.getMyBookings = async (req, res) => {
  try {
    let bookings;

    if (req.user.role === "admin") {
      // Admin gets all users' bookings
      bookings = await Booking.find()
        .populate("eventId")
        .populate("userId", "name email");
    } else {
      // Normal user gets only their own bookings
      bookings = await Booking.find({
        userId: req.user._id,
      }).populate("eventId");
    }

    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.cancelBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    return res.status(404).json({ error: "booking not found" });
  }

  // if (booking.userId.toString() !== req.user._id.toString()) {
  //   return res.status(403).json({ error: "unauthorized" });
  // }

  if (
    booking.userId.toString() !== req.user._id.toString() &&
    req.user.role !== "admin"
  ) {
    return res.status(403).json({ error: "unauthorized" });
  }

  // booking.status = "cancelled";
  // await booking.save();

  // if (booking.status === "confirmed") {
  //   const event = await Event.findById(booking.eventId.id);
  //   event.totalSeats += 1;
  //   await event.save();
  // }

  const wasConfirmed = booking.status === "confirmed";

  booking.status = "cancelled";
  await booking.save();

  if (wasConfirmed) {
    const event = await Event.findById(booking.eventId);
    if (event) {
      event.totalSeats += 1;
      await event.save();
    }
  }

  // await booking.remove();
  res.json({ message: "booking cancelled" });
};
