import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/notebook.dart';
import 'game_screen.dart';

const _months = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', //
  'August', 'September', 'October', 'November', 'December',
];

/// Month view of the Daily Challenge with the streak on top.
class CalendarScreen extends StatefulWidget {
  const CalendarScreen({super.key});

  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  late DateTime _month = _monthOf(clock());
  bool _opening = false;

  static DateTime _monthOf(DateTime d) => DateTime(d.year, d.month);

  Future<void> _play(DateTime day) async {
    if (_opening) return;
    _opening = true;
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => GameScreen.daily(day)));
    _opening = false;
    if (mounted) setState(() {});
  }

  void _turn(int by) =>
      setState(() => _month = DateTime(_month.year, _month.month + by));

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final today = dayOf(clock());
    final doneToday = p.dailyDone(today);
    return Scaffold(
      body: Notebook(
        child: SafeArea(
          child: Column(
            children: [
              const Padding(
                padding: EdgeInsets.fromLTRB(16, 12, 16, 10),
                child: PageHeader('Daily Challenge'),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
                  children: [
                    Row(
                      children: [
                        _stat(
                          Icons.local_fire_department_rounded,
                          'Streak',
                          p.streak,
                        ),
                        const SizedBox(width: 12),
                        _stat(Icons.emoji_events_rounded, 'Best', p.bestStreak),
                      ],
                    ),
                    const SizedBox(height: 16),
                    GamePanel(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        children: [
                          _monthBar(today),
                          const SizedBox(height: 10),
                          _days(p.dailies, today),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      alignment: WrapAlignment.center,
                      spacing: 18,
                      runSpacing: 6,
                      children: [
                        _legend(Pal.rightTile, 'On the day'),
                        _legend(Pal.tile, 'Later'),
                      ],
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(28, 4, 28, 14),
                child: ChunkyButton(
                  label: doneToday ? 'SOLVED TODAY' : 'PLAY TODAY',
                  icon: doneToday
                      ? Icons.check_circle_rounded
                      : Icons.play_arrow_rounded,
                  height: 56,
                  onPressed: doneToday ? null : () => _play(today),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _stat(IconData icon, String label, int days) => Expanded(
    child: GamePanel(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      radius: 20,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          children: [
            Icon(icon, color: Pal.tile, size: 34),
            const SizedBox(width: 8),
            Text(
              '$days',
              style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w700),
            ),
            const SizedBox(width: 8),
            Text(
              label,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _legend(Color color, String text) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 20,
        height: 20,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(6),
          border: Border.all(color: Pal.dark, width: 2),
        ),
      ),
      const SizedBox(width: 6),
      Text(text, style: pageText),
    ],
  );

  Widget _monthBar(DateTime today) => Row(
    children: [
      ChunkyIconButton(
        icon: Icons.chevron_left_rounded,
        size: 40,
        color: GameColors.sky,
        tooltip: 'Previous month',
        onPressed: _month.isAfter(_monthOf(firstDaily))
            ? () => _turn(-1)
            : null,
      ),
      Expanded(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            '${_months[_month.month - 1]} ${_month.year}',
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
          ),
        ),
      ),
      ChunkyIconButton(
        icon: Icons.chevron_right_rounded,
        size: 40,
        color: GameColors.sky,
        tooltip: 'Next month',
        onPressed: _month.isBefore(_monthOf(today)) ? () => _turn(1) : null,
      ),
    ],
  );

  Widget _days(Map<String, bool> done, DateTime today) {
    final count = DateTime(_month.year, _month.month + 1, 0).day;
    final lead = _month.weekday - 1; // weeks start on Monday
    return Column(
      children: [
        Row(
          children: [
            for (final d in const ['M', 'T', 'W', 'T', 'F', 'S', 'S'])
              Expanded(
                child: Center(
                  child: Text(
                    d,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      color: Colors.white70,
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        for (var row = 0; row * 7 < lead + count; row++)
          Row(
            children: [
              for (var i = row * 7 - lead + 1; i <= row * 7 - lead + 7; i++)
                Expanded(
                  child: i < 1 || i > count
                      ? const SizedBox()
                      : _day(
                          DateTime(_month.year, _month.month, i),
                          done,
                          today,
                        ),
                ),
            ],
          ),
      ],
    );
  }

  Widget _day(DateTime day, Map<String, bool> done, DateTime today) {
    final result = done[dayKey(day)];
    final future = day.isAfter(today);
    final isToday = day == today;
    final face = result == null
        ? (future ? Colors.transparent : const Color(0xFF5B54D6))
        : result
        ? Pal.rightTile
        : Pal.tile;
    return Semantics(
      button: !future && result == null,
      child: GestureDetector(
        onTap: future || result != null ? null : () => _play(day),
        child: AspectRatio(
          aspectRatio: 1,
          child: Container(
            margin: const EdgeInsets.all(2.5),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: face,
              borderRadius: BorderRadius.circular(11),
              border: future
                  ? null
                  : Border.all(
                      color: isToday ? GameColors.sun : Pal.dark,
                      width: isToday ? 3 : 2,
                    ),
            ),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                '${day.day}',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: result != null
                      ? Pal.dark
                      : future
                      ? Colors.white54
                      : Colors.white,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
