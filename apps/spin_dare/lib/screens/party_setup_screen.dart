import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/decks.dart';
import '../game/party.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/players_editor.dart';
import 'deck_screen.dart';
import 'party_screen.dart';

class PartySetupScreen extends StatefulWidget {
  const PartySetupScreen({super.key});

  @override
  State<PartySetupScreen> createState() => _PartySetupScreenState();
}

class _PartySetupScreenState extends State<PartySetupScreen> {
  final _players = GlobalKey<PlayersEditorState>();
  late Deck _deck = Progress.instance.deck;

  @override
  void initState() {
    super.initState();
    showHelpOnce(this, HelpTopic.party);
  }

  Future<void> _pickDeck() async {
    final choice = await Navigator.of(context).push(
      MaterialPageRoute<DeckChoice>(builder: (_) => DeckScreen(current: _deck)),
    );
    if (choice == null || !mounted) return;
    Progress.instance.deck = choice.deck;
    setState(() => _deck = choice.deck);
  }

  void _start() {
    FocusScope.of(context).unfocus();
    final p = Progress.instance;
    final names = _players.currentState!.names;
    p.playerNames = names;
    _play(
      Party(
        names: names,
        deckId: _deck.id,
        rounds: p.rounds,
        fairTurns: p.fairTurns,
      ),
    );
  }

  Future<void> _play(Party party) async {
    Progress.instance.party = party;
    await Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => PartyScreen(party: party)));
    if (mounted) setState(() {});
  }

  Widget _section(String title, Widget child) => Padding(
    padding: const EdgeInsets.only(bottom: 18),
    child: GamePanel(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final saved = p.party;
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              const ScreenHeader(
                title: 'Truth or Dare',
                actions: [HelpButton(HelpTopic.party)],
              ),
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(18, 10, 18, 8),
                  child: Column(
                    children: [
                      if (saved != null)
                        _section(
                          'Party in progress, round ${saved.round}',
                          ChunkyButton(
                            label: 'Continue',
                            icon: Icons.play_arrow_rounded,
                            color: GameColors.lime,
                            height: 50,
                            fontSize: 20,
                            onPressed: () => _play(saved),
                          ),
                        ),
                      _section('Players', PlayersEditor(key: _players)),
                      _section(
                        'Deck',
                        DeckTile(
                          deck: _deck,
                          onTap: _pickDeck,
                          trailing: const Icon(
                            Icons.swap_horiz_rounded,
                            size: 32,
                            color: AppColors.ink,
                          ),
                        ),
                      ),
                      _section(
                        'Rounds',
                        ChoiceRow<int>(
                          options: const {
                            3: '3',
                            5: '5',
                            10: '10',
                            0: 'Endless',
                          },
                          value: p.rounds,
                          onChanged: (v) => setState(() => p.rounds = v),
                        ),
                      ),
                      _section(
                        'Who gets picked?',
                        ChoiceRow<bool>(
                          options: const {
                            true: 'Once per round',
                            false: 'Anyone',
                          },
                          value: p.fairTurns,
                          onChanged: (v) => setState(() => p.fairTurns = v),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(28, 8, 28, 12),
                child: ChunkyButton(
                  label: saved == null ? 'START' : 'START NEW',
                  icon: Icons.celebration_rounded,
                  fontSize: 26,
                  onPressed: _start,
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}
