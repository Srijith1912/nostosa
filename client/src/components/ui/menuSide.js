// Where a ⋯ menu opens: below its button, or above it when there's no room
// below (the phone's bottom bar covers the foot of the screen; --nav-bottom is
// its height) and more room above. It grows out of the corner nearest the
// button (.menu-grow with an origin-* class), so it looks like it came from it.
export const opensUp = (button, height) => {
  const box = button.getBoundingClientRect();
  const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-bottom")) || 0;
  const below = window.innerHeight - bar - box.bottom;
  const above = box.top - 72; // the navbar
  return below < height + 8 && above > below;
};

// Classes for a menu fixed to its button's right edge
export const rightMenu = (up) => (up ? "bottom-12 origin-bottom-right" : "top-12 origin-top-right");
