// Normal, Shorts, live, embed and youtu.be links. Same pattern as PostController::getYouTubeVideoId.
const YOUTUBE_ID_PATTERN = /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]+)/;

export const YOUTUBE_URL_ERROR = "Lien YouTube non reconnu. Collez le lien d'une vidéo, d'un Short ou d'un direct YouTube.";

/** Id of the video in a YouTube link, or null when the link is not recognised. */
export function getYouTubeVideoId(url) {
    const match = url?.match(YOUTUBE_ID_PATTERN);
    return match ? match[1] : null;
}

export function getYouTubeThumbnail(url) {
    const videoId = getYouTubeVideoId(url);
    return videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null;
}
