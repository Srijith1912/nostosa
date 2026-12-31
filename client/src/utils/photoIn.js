// Photos fade in from a blur once they've arrived (.photo-in in index.css), so
// a post's or a card's words show first. Give an <img> className="photo-in",
// onLoad={markLoaded} (or call it from your own onLoad) and ref={loadedRef}.
export const markLoaded = (e) => {
  e.currentTarget.dataset.loaded = "true";
};

// Catches a picture that came from the cache before React was listening
export const loadedRef = (el) => {
  if (el && el.complete && el.naturalWidth) el.dataset.loaded = "true";
};
