/* AI Virtual Mirror — embeddable try-on loader. Paste on a product page:
   <div class="aivm-tryon" data-garment="https://yourshop.com/img/dress1.jpg"></div>
   <script src="https://YOUR-MAHILA-HOST/w.js" data-shop="shop_live_xxx"></script>
*/
(function () {
  var script = document.currentScript;
  if (!script) return;
  var shop = script.getAttribute("data-shop");
  var base;
  try { base = new URL(script.src).origin; } catch (e) { return; }
  if (!shop) { console.error("[aivm] missing data-shop on the script tag"); return; }

  function openModal(garment) {
    if (!garment) { console.error("[aivm] missing data-garment on the .aivm-tryon element"); return; }
    var overlay = document.createElement("div");
    overlay.setAttribute(
      "style",
      "position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;"
    );
    var frame = document.createElement("iframe");
    frame.src = base + "/embed/try?shop=" + encodeURIComponent(shop) + "&garment=" + encodeURIComponent(garment);
    frame.setAttribute("allow", "clipboard-write");
    frame.setAttribute(
      "style",
      "width:95vw;max-width:820px;height:92vh;border:0;border-radius:16px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.35);"
    );
    function teardown() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      window.removeEventListener("message", onMsg);
    }
    function onMsg(ev) {
      if (ev.origin === base && ev.data === "aivm:close") teardown();
    }
    overlay.addEventListener("click", function (e) { if (e.target === overlay) teardown(); });
    window.addEventListener("message", onMsg);
    overlay.appendChild(frame);
    document.body.appendChild(overlay);
  }

  function initButtons() {
    var slots = document.querySelectorAll(".aivm-tryon");
    for (var i = 0; i < slots.length; i++) {
      (function (slot) {
        if (slot.getAttribute("data-aivm-ready")) return;
        slot.setAttribute("data-aivm-ready", "1");
        var garment = slot.getAttribute("data-garment");
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = "✨ Try It On";
        btn.setAttribute(
          "style",
          "cursor:pointer;display:inline-flex;align-items:center;gap:6px;background:#861010;color:#fff;border:0;border-radius:10px;padding:10px 16px;font:600 14px system-ui,-apple-system,sans-serif;"
        );
        btn.addEventListener("click", function () { openModal(garment); });
        slot.appendChild(btn);
      })(slots[i]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initButtons);
  } else {
    initButtons();
  }
})();
