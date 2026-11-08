import { observeVideos } from "@/utils/videoDetector";
import { playVideo, pauseVideo, seekVideo, jumpToTime } from "@/utils/videoActions";

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    observeVideos((video) => {
      console.log('Found video element:', video);
    });
  },
});
