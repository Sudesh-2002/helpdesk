export function originCheck(req, res, next) {
  const safe = ["GET", "HEAD", "OPTIONS"].includes(req.method);
  const origin = req.headers.origin;
  if (!safe && origin && origin !== process.env.CLIENT_URL)
    return res.status(403).json({ message: "Bad origin" });
  next();
}