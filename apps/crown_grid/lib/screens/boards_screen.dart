import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/pieces.dart';
import 'game_screen.dart';

/// All boards of one size, easiest first.
class BoardsScreen extends StatefulWidget {
  const BoardsScreen({super.key, required this.size});
  final int size;

  @override
  State<BoardsScreen> createState() => _BoardsScreenState();
}

class _BoardsScreenState extends State<BoardsScreen> {
  static const _columns = 5;
  static const _gap = 9.0;
  ScrollController? _scroll;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_scroll != null) return;
    // Open at the board to play next.
    final next = Progress.instance.nextBoard(widget.size) ?? 0;
    final width = MediaQuery.sizeOf(context).width - 32;
    final row = (width - _gap * (_columns - 1)) / _columns / 0.88 + _gap;
    final offset = (next ~/ _columns - 1) * row;
    _scroll = ScrollController(initialScrollOffset: offset < 0 ? 0 : offset);
  }

  @override
  void dispose() {
    _scroll?.dispose();
    super.dispose();
  }

  Future<void> _open(int index) async {
    if (!Progress.instance.isOpen(widget.size, index)) {
      Fx.play(Sfx.error);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text('Solve the open boards first.'),
            duration: Duration(seconds: 2),
          ),
        );
      return;
    }
    Fx.play(Sfx.tap);
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => GameScreen.board(size: widget.size, index: index),
      ),
    );
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final times = p.times(widget.size);
    final best = p.bestTime(widget.size);
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          '${widget.size}×${widget.size} BOARDS',
                          size: 30,
                        ),
                      ),
                    ),
                    if (best != null) ...[
                      const SizedBox(width: 10),
                      HudChip(
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.emoji_events_rounded,
                              color: GameColors.sun,
                              size: 20,
                            ),
                            const SizedBox(width: 4),
                            Text(formatTime(best)),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              Expanded(
                child: GridView.builder(
                  controller: _scroll,
                  padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: _columns,
                    mainAxisSpacing: _gap,
                    crossAxisSpacing: _gap,
                    childAspectRatio: 0.88,
                  ),
                  itemCount: times.length,
                  itemBuilder: (_, i) => _BoardTile(
                    number: i + 1,
                    time: times[i],
                    open: p.isOpen(widget.size, i),
                    started: p.hasGame(Progress.boardKey(widget.size, i)),
                    onTap: () => _open(i),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BoardTile extends StatelessWidget {
  const _BoardTile({
    required this.number,
    required this.time,
    required this.open,
    required this.started,
    required this.onTap,
  });

  final int number;
  final int time;
  final bool open;
  final bool started;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final solved = time != 0;
    final face = solved
        ? GameColors.lilac
        : open
        ? parchment
        : appStyle.panel;
    final ink = open || solved ? appStyle.outline : Colors.white60;
    return Semantics(
      button: true,
      label:
          'Board $number, ${solved
              ? 'solved'
              : open
              ? 'open'
              : 'locked'}',
      excludeSemantics: true,
      onTap: onTap,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          margin: const EdgeInsets.only(bottom: 4),
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: face,
            borderRadius: BorderRadius.circular(15),
            border: Border.all(color: appStyle.outline, width: 3),
            boxShadow: [
              BoxShadow(color: appStyle.outline, offset: const Offset(0, 4)),
            ],
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              children: [
                if (solved) const CrownIcon(size: 26),
                if (!open) Icon(Icons.lock_rounded, color: ink, size: 18),
                Text(
                  '$number',
                  style: TextStyle(
                    fontSize: solved || !open ? 15 : 24,
                    height: 1.15,
                    fontWeight: FontWeight.w700,
                    color: ink,
                  ),
                ),
                if (time > 0)
                  Text(
                    formatTime(time),
                    style: TextStyle(
                      fontSize: 12,
                      height: 1.1,
                      fontWeight: FontWeight.w600,
                      color: ink,
                    ),
                  ),
                if (!solved && started)
                  Icon(Icons.edit_rounded, color: ink, size: 14),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
