import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

const appStyle = GameStyle(
  outline: Color(0xff171338),
  backgroundTop: Color(0xff5544b9),
  backgroundBottom: Color(0xff171440),
  panel: Color(0xff30276c),
  primary: GameColors.sun,
);
const puffColors = [Color(0xffff829f), Color(0xff5dedda), Color(0xffffd657)];
ThemeData buildTheme() => buildGameTheme(appStyle);
