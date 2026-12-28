import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'tile_paint.dart';

/// A fixed picture made of the real game pieces: logo, help and store art.
class EquationArt extends StatelessWidget {
  const EquationArt({
    super.key,
    required this.equations,
    required this.faces,
    required this.rows,
    required this.cols,
    this.stripColors = const {},
    this.solid = false,
  });

  /// `3 + 4 = 7` across with `4 × 2 = ?` going down from the 4.
  factory EquationArt.logo() => const EquationArt(
    rows: 3,
    cols: 3,
    equations: [
      ([(0, 0), (0, 1), (0, 2)], '+'),
      ([(0, 1), (1, 1), (2, 1)], '×'),
    ],
    faces: {
      (0, 0): ('3', Pal.paper),
      (0, 1): ('4', Pal.tile),
      (0, 2): ('7', Pal.paper),
      (1, 1): ('2', Pal.paper),
      (2, 1): (null, Pal.paper),
    },
    stripColors: {0: Pal.right},
  );

  /// Launcher icon: `3 + 4 = 7` read both ways around a square. Only two
  /// cells a side, so the numbers stay readable at 48 px.
  factory EquationArt.icon() => const EquationArt(
    rows: 2,
    cols: 2,
    equations: [
      ([(0, 0), (0, 1)], '+'),
      ([(0, 0), (1, 0)], '+'),
      ([(0, 1), (1, 1)], '='),
      ([(1, 0), (1, 1)], '='),
    ],
    faces: {
      (0, 0): ('3', Pal.paper),
      (0, 1): ('4', Pal.tile),
      (1, 0): ('4', Pal.tile),
      (1, 1): ('7', Pal.paper),
    },
    stripColors: {0: Pal.right, 1: Pal.right, 2: Pal.right, 3: Pal.right},
    solid: true,
  );

  final List<(List<(int, int)>, String)> equations;

  /// Text and color of the tile on each cell; null text is a blank.
  final Map<(int, int), (String?, Color)> faces;
  final int rows;
  final int cols;
  final Map<int, Color> stripColors;

  /// One plate behind everything, without a hole between the strips.
  final bool solid;

  static const _gap = 0.55;
  static const _edge = 0.15;

  double get _wide => cols + (cols - 1) * _gap + _edge * 2;
  double get _high => rows + (rows - 1) * _gap + _edge * 2 + 0.1;

  @override
  Widget build(BuildContext context) => AspectRatio(
    aspectRatio: _wide / _high,
    child: CustomPaint(painter: _ArtPainter(this)),
  );
}

class _ArtPainter extends CustomPainter {
  const _ArtPainter(this.art);
  final EquationArt art;

  @override
  void paint(Canvas canvas, Size size) {
    final u = size.width / art._wide;
    Rect cell((int, int) c) => Rect.fromLTWH(
      (EquationArt._edge + c.$2 * (1 + EquationArt._gap)) * u,
      (EquationArt._edge + c.$1 * (1 + EquationArt._gap)) * u,
      u,
      u,
    );
    paintStrips(canvas, [
      for (var e = art.equations.length - 1; e >= 0; e--)
        (
          RRect.fromRectAndRadius(
            cell(art.equations[e].$1.first)
                .expandToInclude(cell(art.equations[e].$1.last))
                .inflate(u * 0.05),
            Radius.circular(u * 0.3),
          ),
          art.stripColors[e] ?? Pal.indigo,
        ),
    ], u);
    if (art.solid) {
      final plate = cell((0, 0))
          .expandToInclude(cell((art.rows - 1, art.cols - 1)));
      canvas.drawRect(
        plate.deflate(u * 0.5),
        Paint()..color = art.stripColors[0]!,
      );
    }
    for (final (cells, op) in art.equations) {
      final signs = [op, '='];
      for (var i = 0; i < cells.length - 1; i++) {
        paintSign(
          canvas,
          (cell(cells[i]).center + cell(cells[i + 1]).center) / 2,
          u * 0.4,
          signs[i],
          Colors.white,
        );
      }
    }
    for (final f in art.faces.entries) {
      final (text, color) = f.value;
      final r = cell(f.key).deflate(u * 0.07);
      if (text == null) {
        paintBlank(canvas, r);
      } else {
        paintTile(canvas, r, text, color);
      }
    }
  }

  @override
  bool shouldRepaint(_ArtPainter old) => old.art != art;
}
