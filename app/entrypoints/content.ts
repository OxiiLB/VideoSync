import { observeVideos } from "@/utils/videoDetector";

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    observeVideos((video) => {
      console.log('Found video element:', video);
    });
  },
});
