// The apex and plain HTTP www routes share this permanent redirect.
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.protocol = "https:";
    url.hostname = "www.kernelui.com";
    url.port = "";
    return Response.redirect(url.toString(), 308);
  },
};
