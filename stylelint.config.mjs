export default {
  rules: {
    "color-no-hex": true,
    "declaration-property-value-disallowed-list": {
      "/^(background(-color)?|color|border(-color)?|box-shadow|outline)$/": ["/\\b(?:rgb|hsl)a?\\(/i"],
      "font-weight": ["/^[4-7]00$/"],
      "font-size": ["/^(?:0\\.875|1|1\\.25|2)rem$/"],
      "border-radius": ["/^(?:4|6|8|10|12|16)px$/"],
      "/^(gap|padding|margin)(-inline|-block)?$/": ["/^(?:4|8|12|16|24|32|48|64)px$/"],
    },
  },
};
