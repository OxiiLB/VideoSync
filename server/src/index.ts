import { createServer } from "./app";

const port = Number(process.env.PORT ?? 3000);
const { httpServer } = createServer();

httpServer.listen(port, () => {
  console.log(`VideoSync server running at http://localhost:${port}`);
});
