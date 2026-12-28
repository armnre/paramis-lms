/*
 * Paramis LMS — BigBlueButton 3 plugin: "Chat" button in the actions bar.
 * Replaces the (disabled) reactions button so students reach the class chat
 * with one tap. Registered through the official plugin SDK
 * (window.bbb_plugins[uuid].setActionsBarItems).
 */
(function () {
  "use strict";

  var script = document.currentScript;
  var uuid = script && script.getAttribute("uuid");
  if (!uuid) return;

  var ITEM_ID = "paramisChat";
  var MAX_TRIES = 150;

  function q(test) {
    return document.querySelector('[data-test="' + test + '"]');
  }

  function visible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function focusInput() {
    if (window.innerWidth < 768) return;
    window.setTimeout(function () {
      var input = document.getElementById("message-input");
      if (visible(input)) {
        try {
          input.focus();
        } catch (e) {}
      }
    }, 450);
  }

  var opening = false;

  function openChat() {
    if (visible(q("chatTitle"))) {
      focusInput();
      return;
    }
    if (opening) return;
    opening = true;
    // Open the sidebar first (the chat panel lives inside it).
    if (!visible(q("userListContainer"))) {
      var nav = q("hasUnreadMessages");
      if (!visible(nav)) nav = q("toggleUserList");
      if (visible(nav)) nav.click();
    }
    var clicks = 0;
    var start = Date.now();
    var lastClick = 0;
    var timer = window.setInterval(function () {
      var now = Date.now();
      if (visible(q("chatTitle"))) {
        window.clearInterval(timer);
        opening = false;
        focusInput();
        return;
      }
      if (now - start > 20000) {
        window.clearInterval(timer);
        opening = false;
        return;
      }
      // Click the chat entry only once the sidebar is settled, then give the
      // panel transition time to render before any retry (a blind double
      // click would toggle the chat right back closed).
      if (clicks < 2 && now - lastClick > 8000 && now - start > 700 && visible(q("chatButton")) && !visible(q("chatMessages"))) {
        clicks++;
        lastClick = now;
        q("chatButton").click();
      }
    }, 200);
  }

  var tries = 0;
  function register() {
    tries++;
    var api = window.bbb_plugins && window.bbb_plugins[uuid];
    if (api && typeof api.setActionsBarItems === "function") {
      var ids = null;
      try {
        ids = api.setActionsBarItems([
          {
            id: ITEM_ID,
            type: "ACTIONS_BAR_BUTTON",
            position: "right",
            icon: "chat",
            tooltip: "گفتگو با کلاس",
            label: "گفتگو با کلاس",
            dataTest: "paramisChatBtn",
            hideLabel: true,
            circle: true,
            color: "primary",
            size: "lg",
            onClick: openChat
          }
        ]);
      } catch (e) {
        ids = null;
      }
      if (ids && ids.length) return;
    }
    if (tries < MAX_TRIES) window.setTimeout(register, 200);
  }
  register();
})();
