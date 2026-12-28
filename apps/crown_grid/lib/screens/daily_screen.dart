import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/pieces.dart';
import 'game_screen.dart';

const _months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/// Today's board, the streak and a calendar of solved days.
class DailyScreen extends StatefulWidget {
  const DailyScreen({super.key});

  @override
  State<DailyScreen> createState() => _DailyScreenState();
}

class _DailyScreenState extends State<DailyScreen> {
  Future<void> _play() async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => GameScreen.daily(day: Progress.instance.today),
      ),
    );
    if (mounted) setState(() {});
  }

  Widget _stat(IconData icon, Color color, int value, String label) => Expanded(
    child: GamePanel(
      radius: 20,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          children: [
            Icon(icon, color: color, size: 34),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$value ${value == 1 ? 'day' : 'days'}',
                  style: const TextStyle(
                    fontSize: 21,
                    height: 1.1,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  label,
                  style: const TextStyle(fontSize: 14, color: Colors.white70),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );

  Widget _calendar(int today, Set<int> solved) {
    final date = Daily.dateOf(today);
    final first = Daily.dayNumber(DateTime(date.year, date.month));
    final length = DateTime.utc(date.year, date.month + 1, 0).day;
    final lead = Daily.dateOf(first).weekday - 1;
    Widget cell(int i) {
      final day = first + i - lead;
      if (i < lead || i >= lead + length) return const SizedBox.shrink();
      final done = solved.contains(day);
      return Container(
        margin: const EdgeInsets.all(2),
        padding: const EdgeInsets.all(3),
        decoration: BoxDecoration(
          color: done
              ? GameColors.lilac
              : day == today
              ? parchment
              : Colors.white.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(10),
          border: day == today ? Border.all(color: gold, width: 3) : null,
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: done
              ? const CrownIcon(size: 26)
              : Text(
                  '${i - lead + 1}',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: day == today
                        ? appStyle.outline
                        : day > today
                        ? Colors.white54
                        : Colors.white,
                  ),
                ),
        ),
      );
    }

    return GamePanel(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 10),
      child: Column(
        children: [
          Text(
            '${_months[date.month - 1]} ${date.year}',
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              for (final d in const ['M', 'T', 'W', 'T', 'F', 'S', 'S'])
                Expanded(
                  child: Text(
                    d,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: Colors.white70,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 4),
          for (var week = 0; week * 7 < lead + length; week++)
            Row(
              children: [
                for (var d = 0; d < 7; d++)
                  Expanded(
                    child: SizedBox(height: 40, child: cell(week * 7 + d)),
                  ),
              ],
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final today = p.today;
    final size = Daily.sizeFor(today);
    final done = p.dailyDone;
    final save = p.savedGame(Progress.dailyKey);
    final started = save is Map && save['d'] == today;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: OutlinedText('DAILY CROWN', size: 30),
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
                  children: [
                    Row(
                      children: [
                        _stat(
                          Icons.local_fire_department_rounded,
                          GameColors.peach,
                          p.streak,
                          'Streak',
                        ),
                        const SizedBox(width: 12),
                        _stat(
                          Icons.emoji_events_rounded,
                          GameColors.sun,
                          p.bestStreak,
                          'Best streak',
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    _calendar(today, p.solvedDays),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(28, 4, 28, 8),
                child: Text(
                  done
                      ? 'Solved! A new board arrives at midnight.'
                      : 'One new board every day. '
                            'Solve it to earn a free hint.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(28, 0, 28, 16),
                child: ChunkyButton(
                  label: done
                      ? 'SOLVED TODAY'
                      : started
                      ? 'CONTINUE $size×$size'
                      : 'PLAY $size×$size',
                  icon: done ? Icons.check_rounded : Icons.play_arrow_rounded,
                  onPressed: done ? null : _play,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
