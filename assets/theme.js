(function () {
  var root = document.documentElement;
  var storageKey = "theme-preference";

  function preferredTheme() {
    var saved = null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch (_) {}
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      );
      btn.setAttribute(
        "title",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      );
    }
  }

  applyTheme(preferredTheme());

  var supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (
      !window.CSS ||
      !window.CSS.supports ||
      !window.CSS.supports("transition-behavior", "allow-discrete") ||
      !document.body
    ) {
      return false;
    }
    var probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return (
      window.CSS &&
      window.CSS.supports &&
      window.CSS.supports("overlay", "auto") &&
      canTransitionDisplay()
    );
  }

  function initImageLightbox() {
    var articleImages = document.querySelectorAll(".article-body img");
    if (!articleImages.length || typeof HTMLDialogElement === "undefined") return;

    var dialog = document.createElement("dialog");
    dialog.className = "img-lightbox";
    dialog.setAttribute("closedby", "any");
    dialog.setAttribute("aria-label", "Enlarged image preview");

    var frame = document.createElement("div");
    frame.className = "img-lightbox-frame";

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "img-lightbox-close";
    closeBtn.setAttribute("aria-label", "Close image preview");
    closeBtn.setAttribute("autofocus", "");
    closeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    var previewImg = document.createElement("img");
    previewImg.className = "img-lightbox-img";
    previewImg.alt = "";

    var captionEl = document.createElement("p");
    captionEl.className = "img-lightbox-caption";
    captionEl.hidden = true;

    frame.appendChild(closeBtn);
    frame.appendChild(previewImg);
    frame.appendChild(captionEl);
    dialog.appendChild(frame);
    document.body.appendChild(dialog);

    function closeLightbox() {
      if (!dialog.open || dialog.hasAttribute("data-closing")) return;
      if (!supportsTopLayerExit()) {
        dialog.setAttribute("data-closing", "");
        var anims = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
        if (anims.length > 0) {
          Promise.race([
            Promise.allSettled(
              anims.map(function (a) {
                return a.finished;
              })
            ),
            new Promise(function (resolve) {
              setTimeout(resolve, 600);
            }),
          ]).then(function () {
            if (!dialog.hasAttribute("data-closing")) return;
            dialog.removeAttribute("data-closing");
            dialog.close();
          });
          return;
        }
        dialog.removeAttribute("data-closing");
      }
      dialog.close();
    }

    function openLightbox(src, alt, caption) {
      dialog.removeAttribute("data-closing");
      dialog.classList.remove("is-magnified");
      dialog.scrollTop = 0;
      previewImg.src = src;
      previewImg.alt = alt || "";
      previewImg.title = "Click image to toggle full-width zoom";
      if (caption) {
        captionEl.textContent = caption;
        captionEl.hidden = false;
      } else {
        captionEl.textContent = "";
        captionEl.hidden = true;
      }
      if (!dialog.open) {
        dialog.showModal();
      }
    }

    closeBtn.addEventListener("click", closeLightbox);
    previewImg.addEventListener("click", function () {
      dialog.classList.toggle("is-magnified");
    });

    // Intercept Esc / native light dismiss only when fallback exit animation is needed
    dialog.addEventListener("cancel", function (event) {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeLightbox();
      }
    });

    dialog.addEventListener("close", function () {
      dialog.returnValue = "";
      dialog.classList.remove("is-magnified");
    });

    // Light-dismiss fallback for browsers without <dialog closedby="any"> (e.g. Safari)
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      var isOutside = function (e) {
        var r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      var pressedOutside = false;
      dialog.addEventListener("pointerdown", function (e) {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener("pointerup", function (e) {
        if (pressedOutside && isOutside(e)) {
          closeLightbox();
        }
        pressedOutside = false;
      });
    }

    articleImages.forEach(function (img) {
      var figure = img.closest("figure");
      var figcap = figure ? figure.querySelector("figcaption") : null;
      var captionText = figcap ? figcap.textContent.trim() : "";
      var parentLink = img.closest("a");

      if (parentLink) {
        parentLink.classList.add("img-zoom");
        parentLink.addEventListener("click", function (e) {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          openLightbox(parentLink.getAttribute("href") || img.currentSrc || img.src, img.alt, captionText);
        });
      } else {
        img.classList.add("is-zoomable");
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", (img.alt ? "Enlarge: " + img.alt : "Enlarge image"));
        var trigger = function () {
          openLightbox(img.currentSrc || img.src, img.alt, captionText);
        };
        img.addEventListener("click", trigger);
        img.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            trigger();
          }
        });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      applyTheme(root.getAttribute("data-theme") || preferredTheme());
      btn.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(storageKey, next);
        } catch (_) {}
        applyTheme(next);
      });
    }
    initImageLightbox();
  });
})();
