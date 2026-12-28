import 'dart:math';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/nono_game.dart';
import '../game/picture.dart';
import '../theme.dart';

/// The flower on the home screen, icon and feature graphic.
const _logo = [
  '.o.o.', //
  'ooooo',
  '.oyo.',
  'ooooo',
  '.o.o.',
];

/// One finished pixel, drawn a hair too big so no seams show between pixels.
void paintPixel(Canvas canvas, Rect r, Color color) {
  canvas.drawRect(r.inflate(.35), Paint()..color = color);
  if (r.width < 9) return;
  canvas.drawRRect(
    RRect.fromRectAndRadius(
      r.deflate(r.width * .1),
      Radius.circular(r.width * .18),
    ),
    Paint()..color = const Color(0x1FFFFFFF),
  );
}

/// A chunky filled square: outline, darker lip, face and gloss.
void paintBlock(Canvas canvas, Rect r, Color color, {Color? outline}) {
  final c = r.width;
  final radius = Radius.circular(c * .2);
  if (c < 9) {
    canvas.drawRect(r.deflate(c * .04), Paint()..color = color);
    return;
  }
  final body = r.deflate(c * .05);
  canvas.drawRRect(
    RRect.fromRectAndRadius(body, radius),
    Paint()..color = outline ?? Color.lerp(color, Bloom.ink, .72)!,
  );
  final line = (c * .055).clamp(1.0, 4.0);
  final inner = body.deflate(line);
  canvas.drawRRect(
    RRect.fromRectAndRadius(inner, radius * .8),
    Paint()..color = Color.lerp(color, Colors.black, .3)!,
  );
  final face = Rect.fromLTRB(
    inner.left,
    inner.top,
    inner.right,
    inner.bottom - c * .1,
  );
  canvas.drawRRect(
    RRect.fromRectAndRadius(face, radius * .8),
    Paint()..color = color,
  );
  canvas.drawRRect(
    RRect.fromRectAndRadius(
      Rect.fromLTWH(
        face.left + c * .13,
        face.top + c * .08,
        face.width - c * .26,
        c * .13,
      ),
      Radius.circular(c * .08),
    ),
    Paint()..color = const Color(0x66FFFFFF),
  );
}

/// Finished art, drawn into the whole canvas.
class ArtPainter extends CustomPainter {
  const ArtPainter(this.picture);
  final Picture picture;

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.shortestSide / picture.size;
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = Color(picture.backdrop),
    );
    for (var i = 0; i < picture.length; i++) {
      final color = picture.colorAt(i);
      if (color == null) continue;
      paintPixel(
        canvas,
        Rect.fromLTWH(i % picture.size * c, i ~/ picture.size * c, c, c),
        Color(color),
      );
    }
  }

  @override
  bool shouldRepaint(ArtPainter old) => old.picture != picture;
}

/// Colorless preview of an unfinished game: only what the player filled.
class ProgressPainter extends CustomPainter {
  const ProgressPainter(this.game);
  final NonoGame game;

  @override
  void paint(Canvas canvas, Size size) {
    final n = game.size, c = size.shortestSide / n;
    canvas.drawRect(Offset.zero & size, Paint()..color = Bloom.cream);
    final fill = Paint()..color = Bloom.leaf;
    for (var i = 0; i < game.marks.length; i++) {
      if (game.marks[i] != Mark.filled) continue;
      canvas.drawRect(
        Rect.fromLTWH(i % n * c, i ~/ n * c, c, c).inflate(.3),
        fill,
      );
    }
  }

  @override
  bool shouldRepaint(ProgressPainter old) => true;
}

/// A closed bud: stands for every picture that is not solved yet, because its
/// real silhouette would be the solution.
class BudPainter extends CustomPainter {
  const BudPainter({this.locked = false});
  final bool locked;

  static const _rows = [
    '.....p.....',
    '....ppp....',
    '...ppppp...',
    '...ppppp...',
    '...gpppg...',
    '....ggg....',
    '.g...g...g.',
    '.gg..g..gg.',
    '..gg.g.gg..',
    '...ggggg...',
    '.....g.....',
  ];

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..color = locked ? const Color(0xFFA9BF94) : const Color(0xFFE6F4CB),
    );
    final c = size.shortestSide / 13;
    for (var y = 0; y < 11; y++) {
      for (var x = 0; x < 11; x++) {
        final k = _rows[y][x];
        if (k == '.') continue;
        final color = locked
            ? const Color(0xFF8DA679)
            : k == 'p'
            ? const Color(0xFFF2A48A)
            : const Color(0xFF9CCB84);
        canvas.drawRect(
          Rect.fromLTWH((x + 1) * c, (y + 1) * c, c, c).inflate(.3),
          Paint()..color = color,
        );
      }
    }
  }

  @override
  bool shouldRepaint(BudPainter old) => old.locked != locked;
}

/// Square picture frame with the house outline and lip.
class ArtFrame extends StatelessWidget {
  const ArtFrame({
    super.key,
    this.painter,
    this.child,
    this.color = Bloom.cream,
    this.border = 6,
  });

  final CustomPainter? painter;
  final Widget? child;
  final Color color;
  final double border;

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: 1,
    child: Container(
      margin: const EdgeInsets.only(bottom: 4),
      padding: EdgeInsets.all(border),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(border * 1.6 + 3),
        border: Border.all(color: Bloom.ink, width: 2.5),
        boxShadow: const [BoxShadow(color: Bloom.ink, offset: Offset(0, 4))],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(border * .8),
        child: CustomPaint(painter: painter, child: child),
      ),
    ),
  );
}

/// The logo: a solved 5x5 board with a flower.
class LogoBloom extends StatelessWidget {
  const LogoBloom({super.key});

  @override
  Widget build(BuildContext context) =>
      const AspectRatio(aspectRatio: 1, child: CustomPaint(painter: _Logo()));
}

class _Logo extends CustomPainter {
  const _Logo();

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide;
    final board = RRect.fromRectAndRadius(
      Rect.fromLTWH(0, 0, s, s * .96),
      Radius.circular(s * .13),
    );
    final ink = Paint()..color = Bloom.ink;
    canvas
      ..drawRRect(board.shift(Offset(0, s * .04)), ink)
      ..drawRRect(board, ink)
      ..drawRRect(board.deflate(s * .03), Paint()..color = Bloom.cream);
    final c = s * .172;
    final left = (s - c * 5) / 2, top = (s * .96 - c * 5) / 2;
    for (var i = 0; i < 25; i++) {
      final r = Rect.fromLTWH(left + i % 5 * c, top + i ~/ 5 * c, c, c);
      final letter = _logo[i ~/ 5][i % 5];
      if (letter == '.') {
        paintCross(canvas, r, const Color(0xFF9CCB84));
      } else {
        paintBlock(
          canvas,
          r,
          letter == 'y' ? const Color(0xFFFFCB2E) : const Color(0xFFF9702E),
          outline: Bloom.ink,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_Logo old) => false;
}

/// The mark of a square that stays empty.
void paintCross(Canvas canvas, Rect r, Color color) {
  final d = r.width * .27;
  final p = Paint()
    ..color = color
    ..strokeWidth = max(1.6, r.width * .11)
    ..strokeCap = StrokeCap.round;
  final m = r.center;
  canvas
    ..drawLine(m + Offset(-d, -d), m + Offset(d, d), p)
    ..drawLine(m + Offset(d, -d), m + Offset(-d, d), p);
}

/// One to three stars.
class Stars extends StatelessWidget {
  const Stars(this.count, {super.key, this.size = 18, this.empty});
  final int count;
  final double size;
  final Color? empty;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '$count of 3 stars',
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 3; i++)
          Icon(
            Icons.star_rounded,
            size: size,
            color: i < count
                ? GameColors.sun
                : empty ?? const Color(0x40000000),
            shadows: i < count
                ? const [Shadow(color: Bloom.ink, offset: Offset(0, 1.5))]
                : null,
          ),
      ],
    ),
  );
}
