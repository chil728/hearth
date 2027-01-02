const sharedValues = {
  "/^(background(-color)?|color|border(-color)?|box-shadow|outline)$/": ["/\\b(?:rgb|hsl)a?\\(/i"],
  "font-weight": ["/^[4-7]00$/"],
  "font-size": ["/^(?:0?\\.\\d+|1|1\\.25|2)rem$/", "/^\\d{1,2}px$/"],
  "box-shadow": ["/^(?!inset|var\\(|none|0 0 0 )/"],
  "border-radius": ["/^(?:4|6|8|10|12|16)px$/"],
  "/^(gap|padding|margin)(-inline|-block)?$/": ["/^(?:4|8|12|16|24|32|48|64)px$/"],
};

export default {
  rules: {
    "block-no-empty": true,
    "no-duplicate-selectors": true,
    "declaration-block-no-duplicate-properties": true,
    "color-no-hex": true,
    "property-disallowed-list": [
      "/^--(?:color|tone|type|space|radius|motion|shadow|switch|compact|segment|active-item|button|surface|focus|touch|chart)-/",
      "/^--(?:control-(?:base|extra|font|floor|height|padding|sm|md|lg)|field-(?:font|floor|height|gap|padding-.+))$/",
    ],
    "declaration-property-value-disallowed-list": sharedValues,
  },
  overrides: [{
    files: ["**/workspaces/**/*.css"],
    rules: {
      "declaration-property-value-disallowed-list": {
        ...sharedValues,
        "/^(?:min-)?height$/": ["/^(?:30|34|36|38|40|44|46|48)px$/"],
      },
    },
  }],
};
