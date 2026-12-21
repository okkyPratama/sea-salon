// Long-running server for Docker and local development.
// On Vercel, api/index.ts serves the same app as a function instead.
import app from "./app";

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
