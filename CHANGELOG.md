# Changelog

## [3.0.2](https://github.com/Amayyas/ChessTrainer/compare/v3.0.1...v3.0.2) (2027-01-02)


### Bug Fixes

* **app:** hold the reload while an account's progress is unsent ([790ba10](https://github.com/Amayyas/ChessTrainer/commit/790ba1098491dd7f0179cd5473ddd47497c19e34))
* **app:** load the new version in a page left open ([fb5ba48](https://github.com/Amayyas/ChessTrainer/commit/fb5ba48dab73d0ae9f0c783dd03faad5d81b04b9))
* **auth:** reset per-session state when the account changes ([10a68c9](https://github.com/Amayyas/ChessTrainer/commit/10a68c94713a693320dd7549472c106a3d3b2b52))
* **auth:** reset per-session state when the account changes ([ea381ac](https://github.com/Amayyas/ChessTrainer/commit/ea381ac2ee5e4cbbbeb1c72a654c335a483ac62f))
* **auth:** say when the session has ended ([652e8a8](https://github.com/Amayyas/ChessTrainer/commit/652e8a899757bbfaf6daec5607a22e5487c17163))
* **auth:** sign out of this device only ([0579123](https://github.com/Amayyas/ChessTrainer/commit/057912377fc946cbd1caad9932d17ba05c9279d2))
* **auth:** sign out of this device only ([7c1af0d](https://github.com/Amayyas/ChessTrainer/commit/7c1af0d95914b4466e86e078ae4b1151f0ecde9c))
* **auth:** treat an unreachable server as an outage, not a sign-out ([2f777f9](https://github.com/Amayyas/ChessTrainer/commit/2f777f90d52a3883909afc90379c91b73e713c8f))
* **db:** bound the size of account metadata ([c86b98c](https://github.com/Amayyas/ChessTrainer/commit/c86b98c66d703c3b1146b6963849566a95de092e))
* **db:** bound the size of account metadata ([4fded98](https://github.com/Amayyas/ChessTrainer/commit/4fded98c03adf7780ba809723e7ed11eb6b4afa4))
* **db:** give accounts without a username a neutral one ([e631e67](https://github.com/Amayyas/ChessTrainer/commit/e631e6724fac2f77b70828e55bc20bcd3fe66a1e))
* give accounts without a username a neutral one ([9e4a4a2](https://github.com/Amayyas/ChessTrainer/commit/9e4a4a2748e732ec04d9178da32c6c16013d9b80))
* **profile:** say when a username is a placeholder ([5e8ce1a](https://github.com/Amayyas/ChessTrainer/commit/5e8ce1a2cfcc3faf609d8b9b665b231ea2636d10))
* **progression:** follow what another tab stores ([9fafd47](https://github.com/Amayyas/ChessTrainer/commit/9fafd4767d4657e0f00a8a0025466b07aab02654))
* **progression:** keep playing when the storage is blocked, full or unreadable ([b7104df](https://github.com/Amayyas/ChessTrainer/commit/b7104dfbfc146c4b3a68d4b7a9e10aaa13942bc8))
* **progression:** let a mistake learnt on another device stay learnt ([f660e1a](https://github.com/Amayyas/ChessTrainer/commit/f660e1a954ac53b778a578204c072b639e3a9ed1))
* **progression:** read the account's row again before writing over it ([2a0d2d2](https://github.com/Amayyas/ChessTrainer/commit/2a0d2d2aaed3c090d655af11dd90d9f04f4874ab))
* **progression:** read the row before the gain that follows a refused save ([498ad08](https://github.com/Amayyas/ChessTrainer/commit/498ad08c18d4a4015b7a498ac3499d3148af7b4a))
* **progression:** recognise this browser's own saves in every order ([cb3826a](https://github.com/Amayyas/ChessTrainer/commit/cb3826a0287bf7a97cc24ed96adce45ac1b34774))
* **progression:** stop losing progress between devices, tabs and outages ([5f51933](https://github.com/Amayyas/ChessTrainer/commit/5f51933dc7adf05acb1cad4d3a62a32f79cea5ca))
* **progression:** wait out an outage instead of giving up on it ([34b3bcd](https://github.com/Amayyas/ChessTrainer/commit/34b3bcdb549dc91a05b698fd309272587f899b41))


### Refactoring

* **auth:** leave the same way from every sign-out ([851275f](https://github.com/Amayyas/ChessTrainer/commit/851275f9bdc5a6501814014c2b54c9f0156604ea))

## [3.0.1](https://github.com/Amayyas/ChessTrainer/compare/v3.0.0...v3.0.1) (2027-01-01)


### Bug Fixes

* **functions:** move profile-photo to Supabase's new API keys ([7158743](https://github.com/Amayyas/ChessTrainer/commit/715874308eb87768bcef87e9e7860b2492cf7aba))
* **functions:** read Supabase's new secret key in profile-photo ([30bcd94](https://github.com/Amayyas/ChessTrainer/commit/30bcd94e05b004473a0c29084117d3a457b21429))

## [3.0.0](https://github.com/Amayyas/ChessTrainer/compare/v2.7.0...v3.0.0) (2026-12-27)


### Features

* a link to give feedback in the footer ([a6a00e8](https://github.com/Amayyas/ChessTrainer/commit/a6a00e81d1dd1a59d665de4e731251ee0cf036e5))
* **account:** open the account and legal pages as the others do ([b6e472e](https://github.com/Amayyas/ChessTrainer/commit/b6e472ede46e6941741eda8ff8803205ad64e454))
* **battle:** go on with a game left before its end ([9dc350a](https://github.com/Amayyas/ChessTrainer/commit/9dc350a0cfc5dfc6fc7e1456a698e7d652328fbf))
* **battle:** lay the settings out in rows, the levels as pieces ([5be10de](https://github.com/Amayyas/ChessTrainer/commit/5be10dee3eb91a402afb2b79d0e4b463e3ee5869))
* **battle:** play a game blindfold ([d079d63](https://github.com/Amayyas/ChessTrainer/commit/d079d633f4ff6e687ee040dbf98aa0dfe5434999))
* **battle:** play a game blindfold ([0904aca](https://github.com/Amayyas/ChessTrainer/commit/0904aca24882576c411f00e5694a8efd6fefac8e))
* **battle:** take a game up from a position handed over by the coach ([2484f5d](https://github.com/Amayyas/ChessTrainer/commit/2484f5d5afb8f7530c0deb243f48bc7c923cebe5))
* **board:** a blind board that shows and says only the last move ([1271b9b](https://github.com/Amayyas/ChessTrainer/commit/1271b9b53d4013346246dec3951fd898deae010f))
* **board:** number a move list from the position it starts from ([ef97571](https://github.com/Amayyas/ChessTrainer/commit/ef97571d2843788453c8f1d3ce955403935e3c37))
* **coach:** collect a reviewed game's mistakes as puzzles ([fbd448f](https://github.com/Amayyas/ChessTrainer/commit/fbd448f026463bdf9140e216380b3607388ec8bf))
* **coach:** give the coach's word the page's one box ([a90dd81](https://github.com/Amayyas/ChessTrainer/commit/a90dd81d565fa76d98a0f244097ff79f11b4f784))
* **coach:** import a game from Lichess ([6987f37](https://github.com/Amayyas/ChessTrainer/commit/6987f37ec8f14c2dfce87db5adbfe5724d38ed1e))
* **coach:** import a Lichess game into the coach ([9025aa0](https://github.com/Amayyas/ChessTrainer/commit/9025aa04e3485408ed42cab453d219ed41b1ee08))
* **coach:** name the opening and the move that left theory ([2822912](https://github.com/Amayyas/ChessTrainer/commit/2822912df360859da9cd33808a7f394e887998cf))
* **coach:** name the opening and the move that left theory ([23f3d62](https://github.com/Amayyas/ChessTrainer/commit/23f3d6241da8f74e43ebb46ecbe6aca0e38407e1))
* **coach:** name the strategic theme of a move ([eec7716](https://github.com/Amayyas/ChessTrainer/commit/eec771619145230788804a08cf80ba8b31bcfe2a))
* **coach:** offer to replay the position before a mistake ([589b743](https://github.com/Amayyas/ChessTrainer/commit/589b74304f1fb2aa9af777a992fa3f0bc302ba6e))
* **coach:** open on the game left before its end ([9b61d5e](https://github.com/Amayyas/ChessTrainer/commit/9b61d5ec5e09dcc98a761268c054c705f18dc5e7))
* **coach:** play an opponent, with a coach who speaks ([e9839d6](https://github.com/Amayyas/ChessTrainer/commit/e9839d6fcc08cc82f255a452179942033cc7e8df))
* **coach:** play an opponent, with a coach who speaks ([0ec03c5](https://github.com/Amayyas/ChessTrainer/commit/0ec03c576c3dd0369835e57fab5abed4274c0208))
* **coach:** read a player's recent games from Lichess ([8cdb3c1](https://github.com/Amayyas/ChessTrainer/commit/8cdb3c199819aaf2f5d4c2207630e86f7d193435))
* **coach:** replay the position before a mistake against the engine ([0e2e880](https://github.com/Amayyas/ChessTrainer/commit/0e2e880b72b00a57a72d96bec4f42260d7f56063))
* **coach:** work out what to say about a move ([0a8fa43](https://github.com/Amayyas/ChessTrainer/commit/0a8fa43ff237e14cc863b4328772ef7785b814b2))
* **design:** an evening edition — the newsprint palette at night ([fd2fae7](https://github.com/Amayyas/ChessTrainer/commit/fd2fae77d59beb9c9f71d25cfc42d52240c36e69))
* **design:** an evening edition of the newsprint palette ([3709f14](https://github.com/Amayyas/ChessTrainer/commit/3709f149d12adad6cda69a6c3627a5a9d00b7299))
* **design:** set every page the way the profile is ([458aa78](https://github.com/Amayyas/ChessTrainer/commit/458aa781d0ec6e74b89880d5ecdb2692abfcfa5d))
* go on with a game left before its end ([0ee34fb](https://github.com/Amayyas/ChessTrainer/commit/0ee34fb43873e188e264c9226173dbd0c9dbf7ad))
* **home:** present the coach as a game against an opponent ([59922ad](https://github.com/Amayyas/ChessTrainer/commit/59922ad7e866d57e97542e81bfe90ddc7722c214))
* **home:** set the dashboard as the profile is ([da1dccf](https://github.com/Amayyas/ChessTrainer/commit/da1dccf13039dda640ad27a3ac4fdd423f5fb6b8))
* **hunt:** show the champions as seals and rule the scores off ([74855f5](https://github.com/Amayyas/ChessTrainer/commit/74855f5605510a6a6bb52c0f1f01c05f0489bef9))
* **i18n:** a link to the same page in the other language, in the footer ([ffcf19e](https://github.com/Amayyas/ChessTrainer/commit/ffcf19ed725d040652044c38e6e568333bdc06ca))
* **i18n:** a locale and typed phrase sets per language ([dd1ea3b](https://github.com/Amayyas/ChessTrainer/commit/dd1ea3bac55910e1cd8824e380adb18030c1103a))
* **i18n:** a one-time suggestion of the reader's language, and the two-language rule ([02a7aa3](https://github.com/Amayyas/ChessTrainer/commit/02a7aa36a61c806cacfa2c446a1a805de094a6d0))
* **i18n:** Battle mode in French and English ([4e88795](https://github.com/Amayyas/ChessTrainer/commit/4e887950cf348706ce2d7a2cc94d45d3bb7c6e33))
* **i18n:** Battle mode in French and English ([77a5ae0](https://github.com/Amayyas/ChessTrainer/commit/77a5ae08521478a9a9445e5dc8db203d7c654f57))
* **i18n:** English addresses under /en/, and a language switch ([6a36987](https://github.com/Amayyas/ChessTrainer/commit/6a36987763abb65c24e0e703c3e1278926bec195))
* **i18n:** foundations — locale, typed phrase sets, the page's frame in English ([16374c3](https://github.com/Amayyas/ChessTrainer/commit/16374c36484eca81fbdf3db6ae99204025f4cdb4))
* **i18n:** moves typed and read in the reader's notation ([0c6995e](https://github.com/Amayyas/ChessTrainer/commit/0c6995e8c824ad4cc33f00934f146e78be0086c6))
* **i18n:** offer the page in the reader's language, once ([a59a596](https://github.com/Amayyas/ChessTrainer/commit/a59a5963b4aceadcdaea340596bc65de61420392))
* **i18n:** opening names in English ([8b2a265](https://github.com/Amayyas/ChessTrainer/commit/8b2a265757262904bb093e0b4af0ce703bf149e9))
* **i18n:** progression and the dashboard in French and English ([a24a0ff](https://github.com/Amayyas/ChessTrainer/commit/a24a0ff8c61c191d1519eb1820afcb870868e2d3))
* **i18n:** send English players back to English pages from email and Google ([703eaf5](https://github.com/Amayyas/ChessTrainer/commit/703eaf57cdbceca05614269aea80eb5f634b50f8))
* **i18n:** serve every page at an English address under /en/ ([4b743bf](https://github.com/Amayyas/ChessTrainer/commit/4b743bf0b58ba26ee83986e949e960c0c668e15e))
* **i18n:** the account screens and the profile in French and English ([18a4e74](https://github.com/Amayyas/ChessTrainer/commit/18a4e749786b61fe2f4219127578d48cc3976f88))
* **i18n:** the account screens in French and English ([53c7190](https://github.com/Amayyas/ChessTrainer/commit/53c7190c5f1d53b8728c841f8367355989023f45))
* **i18n:** the activity feed said in the reader's language ([595a94d](https://github.com/Amayyas/ChessTrainer/commit/595a94d17d49dd607b563294681b27c3d979fc69))
* **i18n:** the board's controls in French and English ([87547a9](https://github.com/Amayyas/ChessTrainer/commit/87547a9fddc24d58b91fd40d80177957f91206ac))
* **i18n:** the boards in French and English ([b286df8](https://github.com/Amayyas/ChessTrainer/commit/b286df8efb9d80df6ee28901267fb332b5baccd6))
* **i18n:** the coach in French and English ([b9e6ec3](https://github.com/Amayyas/ChessTrainer/commit/b9e6ec30b13a485b2ed7e0128bd3f592f543bb41))
* **i18n:** the coach, the grades, the openings and the landing in French and English ([eed9f4a](https://github.com/Amayyas/ChessTrainer/commit/eed9f4a9870171210f343d80cd50da190bb1a3af))
* **i18n:** the engine levels' names and descriptions in English ([0ec8ec6](https://github.com/Amayyas/ChessTrainer/commit/0ec8ec6376036dc0c7dc88247830f8b8687c2bd9))
* **i18n:** the Hunt, the leaderboard, progression and the dashboard in French and English ([58b2723](https://github.com/Amayyas/ChessTrainer/commit/58b2723427b8895ba89c4ee5f950829216c765d4))
* **i18n:** the landing page in French and English ([e56cbd8](https://github.com/Amayyas/ChessTrainer/commit/e56cbd8e968b452d01e4c78784373b42b2a20ecf))
* **i18n:** the leaderboard in French and English ([7909538](https://github.com/Amayyas/ChessTrainer/commit/79095388390a3ee6cb364420ce48e8ff5db85448))
* **i18n:** the legal notice and the privacy policy in English ([d8a9586](https://github.com/Amayyas/ChessTrainer/commit/d8a95865ca3aed78152e6dc7e1ed373fa648b4be))
* **i18n:** the legal pages in English ([a1ff88e](https://github.com/Amayyas/ChessTrainer/commit/a1ff88ead927c34c146d79649fb4d1324dca3058))
* **i18n:** the move grades named in French and English ([88ea054](https://github.com/Amayyas/ChessTrainer/commit/88ea054ee10f06ee81e458e509c5ee224af9f853))
* **i18n:** the page's frame in French and English ([9318f7d](https://github.com/Amayyas/ChessTrainer/commit/9318f7df99166465ad7d83ee634dfc3baebd1532))
* **i18n:** the Piece Hunt in French and English ([c45ad95](https://github.com/Amayyas/ChessTrainer/commit/c45ad95323a43ad68c97a58b678b7884f31a442c))
* **i18n:** the profile page in French and English ([e9e1855](https://github.com/Amayyas/ChessTrainer/commit/e9e1855fa6003c3cbe4bf98efcbbcbddf73b690e))
* **i18n:** the puzzle modes in French and English ([1c75016](https://github.com/Amayyas/ChessTrainer/commit/1c7501687fc36c5188839b279abd2d4a4e29dc36))
* **i18n:** the puzzle modes in French and English ([1ddc792](https://github.com/Amayyas/ChessTrainer/commit/1ddc792c8e852c1b89e598d829b1492f2fcba640))
* **i18n:** the shared diagram in French and English ([b0e0cee](https://github.com/Amayyas/ChessTrainer/commit/b0e0cee8cdf501a796bf668ef81c3a2948a1adc9))
* **i18n:** the sign-up and password emails in French and English ([0bbff4f](https://github.com/Amayyas/ChessTrainer/commit/0bbff4fa71db5634763f61a73314068634a8954d))
* **i18n:** the sign-up and password emails in French and English ([f2523bf](https://github.com/Amayyas/ChessTrainer/commit/f2523bfa37c71a75126bfc6925b6f2ed51c09b56))
* **i18n:** what the boards say to a screen reader, in French and English ([b751558](https://github.com/Amayyas/ChessTrainer/commit/b75155819084606256d0e93960387b5a4727c57b))
* **layout:** a link to give feedback, in the footer of every page ([b4721dc](https://github.com/Amayyas/ChessTrainer/commit/b4721dc6c966a1dfa648d849ad7d7fcc40922224))
* **leaderboard:** larger player photos, in colour ([c8f8ab8](https://github.com/Amayyas/ChessTrainer/commit/c8f8ab829fb6382c8abd46d7c9cb9dcacc2f5744))
* **leaderboard:** mark the first three ranks in ink ([421ff73](https://github.com/Amayyas/ChessTrainer/commit/421ff735449a8cede0953a6cc6ef37b14e838cf1))
* **leaderboard:** set the photo at the size of the rank beside it ([083d45b](https://github.com/Amayyas/ChessTrainer/commit/083d45bc4083df12f5edbf32b909c2f450202818))
* **profile:** a profile about the player, and settings on a page of their own ([4ad1732](https://github.com/Amayyas/ChessTrainer/commit/4ad173248115899eb94100307416eeee182f7002))
* **profile:** open the profile on the player, and settings on a page of their own ([e47cf57](https://github.com/Amayyas/ChessTrainer/commit/e47cf5761837980a727fe01e3b018bbc658add0e))
* **profile:** show players' photos in their own colours ([184fe61](https://github.com/Amayyas/ChessTrainer/commit/184fe613f5a10eccd1298ab9fe2873fec83edcb9))
* **progression:** add twelve badges across the four modes ([c9a8209](https://github.com/Amayyas/ChessTrainer/commit/c9a82094766615277f183ae2f52d31d0bde93ea3))
* **progression:** award experience for a daily challenge ([aebd725](https://github.com/Amayyas/ChessTrainer/commit/aebd7250545b87d12c11d08fc4f51a8804f87e36))
* **progression:** award experience for Rush, endgames and mistakes ([137d4af](https://github.com/Amayyas/ChessTrainer/commit/137d4af62fb90978fd35a2d123b5cf7a43a1dc6b))
* **progression:** experience by level beaten, and for every mode ([8f588ab](https://github.com/Amayyas/ChessTrainer/commit/8f588ab05dfbe7fefd3c81a1fa252a14d801e546))
* **progression:** pay a win by the level it was won against ([9e1ac0d](https://github.com/Amayyas/ChessTrainer/commit/9e1ac0d48df9e9cf4f10be991e634b435e6347e0))
* **progression:** say how accurate the last games were, one bar each ([56c7456](https://github.com/Amayyas/ChessTrainer/commit/56c7456c0d062b4a79e067cad8df21edd3434a00))
* **progression:** show which badges are earned and how far the others are ([169f07f](https://github.com/Amayyas/ChessTrainer/commit/169f07f428ec5cd5c4de3061f6ac1101340c2adf))
* **progression:** tell the player when a badge is earned ([c333cc1](https://github.com/Amayyas/ChessTrainer/commit/c333cc182370c5785b564427df0d69611db159e0))
* **progression:** twelve more badges, announced when earned ([d4f4535](https://github.com/Amayyas/ChessTrainer/commit/d4f4535a3a06b8c7a6ea839868ca7ccc55fdd3d7))
* **puzzle:** add a "Mes erreurs" tab to replay one's own mistakes ([8201c06](https://github.com/Amayyas/ChessTrainer/commit/8201c064cc8d5893f915a432fa8845dd0c425211))
* **puzzle:** add a Puzzle Rush tab ([2196f73](https://github.com/Amayyas/ChessTrainer/commit/2196f73468382e1765b04b0157d3d332e8f241dd))
* **puzzle:** add an Endgames tab ([9b244d6](https://github.com/Amayyas/ChessTrainer/commit/9b244d65518957ef7a490e6909d58795157e66c0))
* **puzzle:** add an expert difficulty band above 2200 ([6f71109](https://github.com/Amayyas/ChessTrainer/commit/6f711091a4c83561df3a4bef0318e3b14bb16653))
* **puzzle:** an expert band, with 450 puzzles rated 2050 to 2650 ([30b6b4e](https://github.com/Amayyas/ChessTrainer/commit/30b6b4e57591ccb1f9e31afa325e80aedbf16900))
* **puzzle:** import 450 puzzles rated 2050 to 2650 ([8c06688](https://github.com/Amayyas/ChessTrainer/commit/8c066881b6d28039d584f059ff89702404f3e738))
* **puzzle:** keep a personal Puzzle Rush ranking in the progression ([9e66f26](https://github.com/Amayyas/ChessTrainer/commit/9e66f26eea52ac7ca9f5201fea5141d508b2652f))
* **puzzle:** keep the player's mistakes as puzzles on a review schedule ([6c58121](https://github.com/Amayyas/ChessTrainer/commit/6c58121f7b229008bc1bee2beb9b786109a1dd3b))
* **puzzle:** play an endgame out against Stockfish ([272fd11](https://github.com/Amayyas/ChessTrainer/commit/272fd11e53c6f2f60fbf787f7456f480960c79c7))
* **puzzle:** put the title above the tabs, and the views in columns ([45606af](https://github.com/Amayyas/ChessTrainer/commit/45606af04202c24a0281869405926efafe0a595e))
* **puzzle:** Puzzle Rush, with a personal ranking ([757ebd8](https://github.com/Amayyas/ChessTrainer/commit/757ebd8eb2f64db4835c98c1bcc1a46fd3924774))
* **puzzle:** run a Puzzle Rush session ([dbbb4ad](https://github.com/Amayyas/ChessTrainer/commit/dbbb4adf9ae7b759682e5faa74bfc5e2505ec059))
* **puzzle:** the endgames to know, and a record of those mastered ([0322c03](https://github.com/Amayyas/ChessTrainer/commit/0322c0362676d3ed641cdaef495001289c7b3edd))
* **puzzle:** the endgames to know, played against Stockfish ([8c565b5](https://github.com/Amayyas/ChessTrainer/commit/8c565b58b9f58c504b45b3cedbeff5b51659f65d))
* **puzzle:** your own mistakes, set again as puzzles ([be57207](https://github.com/Amayyas/ChessTrainer/commit/be5720709fbd39d8a5feafa56a9c01a73478320f))
* **scripts:** build a French opening book from the Lichess table ([d3ee81b](https://github.com/Amayyas/ChessTrainer/commit/d3ee81b2d82b0acc74a5158f35101cbf95a385af))
* **scripts:** top up the puzzle pool instead of rebuilding it ([67a0e24](https://github.com/Amayyas/ChessTrainer/commit/67a0e24dfb0ded78795b21a8d89b7e51032e41a2))
* **security:** let the browser reach lichess.org, and say so ([ea4cdea](https://github.com/Amayyas/ChessTrainer/commit/ea4cdea1c8bb368b22b7e446c5791174eb060d46))
* **seo:** English titles, and every page pointing at its other language ([a8665d0](https://github.com/Amayyas/ChessTrainer/commit/a8665d008e6e0ea818ff6cdbd953525c16f558ce))
* **seo:** prerender the English home page and the English page heads ([459a7fa](https://github.com/Amayyas/ChessTrainer/commit/459a7fad49ea396de44e3f7bc2b9f9b060cc7e69))
* **seo:** titles, hreflang and prerendered heads for the English pages ([94096ce](https://github.com/Amayyas/ChessTrainer/commit/94096ceb334f5271213f7e5f87e50a318ce16d0d))
* **share:** draw a position as a printed diagram image ([52624f3](https://github.com/Amayyas/ChessTrainer/commit/52624f30a0370206b2594a3317d0f6c78a0d94b0))
* **share:** share any coach position as a printed diagram ([8ec315a](https://github.com/Amayyas/ChessTrainer/commit/8ec315a5112a07a72d554a567ed70ec28f0b9aa9))
* **share:** share or save the diagram from the coach ([670afb3](https://github.com/Amayyas/ChessTrainer/commit/670afb384d5d770868d23831ccef1eaf0dbcac71))
* **store:** a place on the device for one unfinished game per mode ([6846b65](https://github.com/Amayyas/ChessTrainer/commit/6846b655b1e73c6d8392480dda0aaf7a982bf602))
* **theme:** let the player choose the day or the evening edition ([905bef4](https://github.com/Amayyas/ChessTrainer/commit/905bef422a21ac2b57073051acfd0f1bd2656ec6))
* **ui:** share the profile's figurine header, seals and page columns ([c58a525](https://github.com/Amayyas/ChessTrainer/commit/c58a5259ee2cf9465843b1cedd6d048044f08a08))


### Bug Fixes

* **battle:** call a flag a draw when the other side cannot mate ([8312ca7](https://github.com/Amayyas/ChessTrainer/commit/8312ca7017c58bcdbd06e3eaf9400f2f70f7e6c2))
* **battle:** call a flag a draw when the other side cannot mate ([012f29e](https://github.com/Amayyas/ChessTrainer/commit/012f29e8a424ee02e0ae12fbbe183550e1752f23))
* **battle:** keep the clocks as of the moment the page is left ([92c97ba](https://github.com/Amayyas/ChessTrainer/commit/92c97ba1e11cf80aaf1be5d2514911abc104a2df))
* **battle:** refuse a move played after the flag fell ([3649333](https://github.com/Amayyas/ChessTrainer/commit/36493336b2d639e2e1bcdf43017fae7bc7030421))
* **coach:** do not count an exchange as over on a check ([2956981](https://github.com/Amayyas/ChessTrainer/commit/29569817369fd6b72e7d5391a7bc73dbe98bb279))
* **coach:** do not pass a game on in the commit its owner changes ([211444e](https://github.com/Amayyas/ChessTrainer/commit/211444e8117ebcb2c8259fa3eacb2438b881938d))
* **coach:** give castling advice that holds in check ([dbba617](https://github.com/Amayyas/ChessTrainer/commit/dbba617d1d97b39abb537855ce3dc35cfd61ccb0))
* **coach:** give skipped positions another chance after a retry ([677a4b4](https://github.com/Amayyas/ChessTrainer/commit/677a4b40132180be4ef8298a7ddb5e8905da9ad1))
* **coach:** keep a game's facts through a review and a change of mode ([9735b18](https://github.com/Amayyas/ChessTrainer/commit/9735b1824c6c941f00dcb39c184b6a803858c353))
* **coach:** read past the horizon for a capture a check puts off ([531e77d](https://github.com/Amayyas/ChessTrainer/commit/531e77da59e1cbcfe532a4a73d7fbdf8d907887e))
* **coach:** read the latest moves of a game before the older ones ([82bab96](https://github.com/Amayyas/ChessTrainer/commit/82bab96ad7874fa97e9887d01465c6a3fd07ee97))
* **coach:** stop the coach claiming more than the lines show ([a64d560](https://github.com/Amayyas/ChessTrainer/commit/a64d560871f8de01bd4f8d2baae0abaa10317f74))
* complete the privacy policy, English plurals and the README's coach ([b11dea5](https://github.com/Amayyas/ChessTrainer/commit/b11dea54c359d2d62f2c63ed6d175b1816692353))
* **db:** bound the size of a progression row on the server ([49f0268](https://github.com/Amayyas/ChessTrainer/commit/49f02686d8e676236760476a2805d57d69a1e398))
* **db:** bound the size of a progression row on the server ([7858f48](https://github.com/Amayyas/ChessTrainer/commit/7858f48636fede07a129ce15fec1618cc28d9c74))
* **db:** drop the achievements table, which nothing uses ([94f8a2b](https://github.com/Amayyas/ChessTrainer/commit/94f8a2b4e3d467d995f7080cf096e5a1619f9994))
* **db:** drop the achievements table, which nothing uses ([b684d88](https://github.com/Amayyas/ChessTrainer/commit/b684d88a2603a54d14fa538c292ebf5d7f9e4d34))
* **db:** keep a backup's players out of Docker, and off a stranger's server ([39260db](https://github.com/Amayyas/ChessTrainer/commit/39260db84f3ac75d70982d07fa5c7e06cb225636))
* **db:** leave no partial copy when the password prompt is interrupted ([9f77165](https://github.com/Amayyas/ChessTrainer/commit/9f7716524eccdc45d47572484e6a491b6baab450))
* **deps:** raise ws and cross-spawn past their new advisories ([a3b2ca7](https://github.com/Amayyas/ChessTrainer/commit/a3b2ca7fffcebcff493a3c7710d55319f51f3c08))
* **deps:** raise ws and cross-spawn past their new advisories ([5c05e7f](https://github.com/Amayyas/ChessTrainer/commit/5c05e7f3b025ea10224a22e7cda09ac95324dea1))
* **engine:** download the wasm before the boot deadline starts ([c6466fe](https://github.com/Amayyas/ChessTrainer/commit/c6466fe6b594b1caa01084738169a452b52ab233))
* **engine:** drop the searches queued on an engine that was shut down ([4dc2661](https://github.com/Amayyas/ChessTrainer/commit/4dc266161627f903140afa50bca2ccedbcebbf8e))
* **engine:** fetch the engine file again before a replacement worker ([4eb4ca4](https://github.com/Amayyas/ChessTrainer/commit/4eb4ca4811f04b03cd7791c0ad78879bf7f2dc72))
* **engine:** load the engine on slow connections, and say when it cannot ([c3a25c3](https://github.com/Amayyas/ChessTrainer/commit/c3a25c30ac785d1c2a708bb8a61df45ccb16d818))
* **engine:** report a replacement worker that never answered ([e207233](https://github.com/Amayyas/ChessTrainer/commit/e207233912684fcd541885f767b2d4fbaeaa4529))
* **engine:** say when the engine could not load, and offer a retry ([5959773](https://github.com/Amayyas/ChessTrainer/commit/5959773643905d530e02c7d4fb3e67cc4b1745a6)), closes [#179](https://github.com/Amayyas/ChessTrainer/issues/179)
* **engine:** stay analysing until every outstanding search has answered ([11b6397](https://github.com/Amayyas/ChessTrainer/commit/11b639701469122b216de38414de58501fa92a37))
* **engine:** stay analysing until every outstanding search has answered ([a71fcf1](https://github.com/Amayyas/ChessTrainer/commit/a71fcf174c7638725c3dfc34d82338fb90ea4566))
* **hunt:** keep enemy bishops within the bishop champion's reach ([2b17f04](https://github.com/Amayyas/ChessTrainer/commit/2b17f045afa5d790b079825eef6c612e7de85bec))
* **hunt:** keep enemy bishops within the bishop champion's reach ([591e37d](https://github.com/Amayyas/ChessTrainer/commit/591e37dc8ce924e8f03ac070321682ad24838f20))
* **hunt:** tell the truth about a score that did not reach the leaderboard ([2565989](https://github.com/Amayyas/ChessTrainer/commit/25659896b4595e7a4e47973f253dd35454dfa65d))
* **hunt:** tell the truth about a score that did not reach the leaderboard ([ae47f9f](https://github.com/Amayyas/ChessTrainer/commit/ae47f9ff42f9c477fe13d761ac988dbf594f6f19))
* **i18n:** call the English dashboard tab "Stats", not "Home" ([e3f07e0](https://github.com/Amayyas/ChessTrainer/commit/e3f07e04de5d087be0c6ace71c7773320292e0aa))
* **i18n:** call the English dashboard tab "Stats", not "Home" ([161bb9f](https://github.com/Amayyas/ChessTrainer/commit/161bb9f6a6e72d92f500f35ac0295a19327989b4))
* **i18n:** read the language of an address whatever its case ([2fbad58](https://github.com/Amayyas/ChessTrainer/commit/2fbad589195ff7a20a3dc9d3b19998a1c0636ef0))
* **i18n:** read the language of an address whatever its case ([f584c7d](https://github.com/Amayyas/ChessTrainer/commit/f584c7d5a280176b3b6f29413074207a3777a98b))
* **i18n:** restore the accent in the Hunt's French description ([27a1aee](https://github.com/Amayyas/ChessTrainer/commit/27a1aee01debc2dcc3e5e13d01417695b0d22ba9))
* **i18n:** restore the accent in the Hunt's French description ([31b3bfd](https://github.com/Amayyas/ChessTrainer/commit/31b3bfd51276743c3686e6690683ccdf3c0c817f))
* **leaderboard:** drop an answer for a filter no longer selected ([b4ad21a](https://github.com/Amayyas/ChessTrainer/commit/b4ad21aca6000ac4e45748120cdec117befc3e3f))
* **leaderboard:** rank each player's best on the server ([b0ea57a](https://github.com/Amayyas/ChessTrainer/commit/b0ea57abe532e4ecfcecf2ac93dc8791f14edfd2))
* **leaderboard:** rank each player's best on the server ([9aaf559](https://github.com/Amayyas/ChessTrainer/commit/9aaf559da99e06e6aebd37cc0672fae056958a1e))
* **leaderboard:** read the board from the server's best-per-player function ([a5feb39](https://github.com/Amayyas/ChessTrainer/commit/a5feb39f435ebce69c60085efb70b54373bfa2c4))
* **legal:** list everything an account keeps in the privacy policy ([5c12919](https://github.com/Amayyas/ChessTrainer/commit/5c12919a178884617b2c4ba8ac2ce3355f4386c3))
* **legal:** list the new counters in the privacy policy ([03a5cc3](https://github.com/Amayyas/ChessTrainer/commit/03a5cc3f927aecd1bc74145916e7cf506b078ee9))
* **legal:** send players to the settings to delete their account ([ab92145](https://github.com/Amayyas/ChessTrainer/commit/ab92145920b04ff589a8b6e7d7c7608ac726c5a2))
* **profile:** empty the photo folder on every account deletion ([77bc5d1](https://github.com/Amayyas/ChessTrainer/commit/77bc5d1b6afa15b165a47afc6171533060aaf07b))
* **profile:** empty the photo folder on every account deletion ([fe98763](https://github.com/Amayyas/ChessTrainer/commit/fe98763c59a82fec05fc9f1b0047485b1b346b89)), closes [#174](https://github.com/Amayyas/ChessTrainer/issues/174)
* **profile:** show the piece again when the account outlives its photo ([5cbf51f](https://github.com/Amayyas/ChessTrainer/commit/5cbf51f96253b6d74ed6206a3b7859bf74260701))
* **progression:** fingerprint a pulled row the same way on every day ([5735110](https://github.com/Amayyas/ChessTrainer/commit/57351101f9b1be86daaac6a11b6b8ee52b4c64fb))
* **progression:** keep progress this device never sent ([33b5d07](https://github.com/Amayyas/ChessTrainer/commit/33b5d07035d1574278992e25f996ad6b76c12ee6))
* **progression:** keep progress this device never sent ([c168d90](https://github.com/Amayyas/ChessTrainer/commit/c168d90e794e983ea130512b1a96279d54ea8022)), closes [#176](https://github.com/Amayyas/ChessTrainer/issues/176)
* **puzzle:** count zero in the plural on the English pages ([6bae158](https://github.com/Amayyas/ChessTrainer/commit/6bae158ad90115735cd55e61bd36f431bfce1f77))
* **scripts:** expect the English home page to be prerendered ([1a059cc](https://github.com/Amayyas/ChessTrainer/commit/1a059cc2b692516eb0534287116773279ce24c59))
* **scripts:** expect the English home page to be prerendered ([a039066](https://github.com/Amayyas/ChessTrainer/commit/a03906628b637c334d5174032e2e562bb57da09a))
* **scripts:** refuse a malformed ECO code from the downloaded table ([3dcfe64](https://github.com/Amayyas/ChessTrainer/commit/3dcfe64157c4fdf3bc90ae5702e5e2d2c81e6a38))
* **store:** play on when the browser has no room to keep the game ([b4367ef](https://github.com/Amayyas/ChessTrainer/commit/b4367efa5a9786c54608e4543b154b30bb3e33c7))


### Performance

* **coach:** keep an analysis that lands after a move is played ([510528c](https://github.com/Amayyas/ChessTrainer/commit/510528ca7cf1dd750e57617aff7cce3f3e410e4c))
* **coach:** keep an analysis that lands after a move is played ([a73841a](https://github.com/Amayyas/ChessTrainer/commit/a73841aea1fff4514c72b5427b077ec1e615c781))


### Refactoring

* **battle:** give the setup's settings a file of their own ([d327a36](https://github.com/Amayyas/ChessTrainer/commit/d327a36c32e5c967f9db7760c0cc22c782e24b75))
* **board:** lift the spoken-moves hook out of the board ([1aecba0](https://github.com/Amayyas/ChessTrainer/commit/1aecba02bdb0dae3cd2d66cafe2ce03ba88d7d66))
* **engine:** share the battle's opponent as a hook ([bcf0213](https://github.com/Amayyas/ChessTrainer/commit/bcf02133029540bdf6ce199a856577075487d90b))
* **format:** set numbers and dates in the reader's locale ([7d1829e](https://github.com/Amayyas/ChessTrainer/commit/7d1829ec5a58ce8d25806b4bbad3d06c974e7f80))
* **notation:** move moveNumberIn next to the notation it numbers ([22f35d3](https://github.com/Amayyas/ChessTrainer/commit/22f35d3aee6ecc42ad20f5405054f021faf22366))
* **progression:** fingerprint a snapshot as the server reads it back ([3dafdbe](https://github.com/Amayyas/ChessTrainer/commit/3dafdbe04e0ce1e6df4c2d7de009cd744c978694))
* **progression:** remember which copy the server last held ([ae557ad](https://github.com/Amayyas/ChessTrainer/commit/ae557ad3497607e88df284a2ff8c4e7b293f4982))
* **puzzle:** lift the board column shared by the puzzle modes ([64badb6](https://github.com/Amayyas/ChessTrainer/commit/64badb6cab54eccbcddaabb1a219bf94413c5199))
* **scripts:** move the Stockfish pins into scripts/lib/stockfish-pins.mjs ([2d0e443](https://github.com/Amayyas/ChessTrainer/commit/2d0e443df108382c5b2642fdb11a1d3007f3a5d2))
* **store:** drop the unused useLevelProgress hook ([d5f4e4e](https://github.com/Amayyas/ChessTrainer/commit/d5f4e4ef232f37c5a6039d2c07d418d528ac1382))
* **store:** drop the unused useLevelProgress hook ([21be1ca](https://github.com/Amayyas/ChessTrainer/commit/21be1cacf8db3e00b326a8c38ea16a47f0831223))


### Chores

* release 3.0.0 ([519dfb3](https://github.com/Amayyas/ChessTrainer/commit/519dfb3095b530a9b86d946f4cf731217b0fb7e0))

## [2.7.0](https://github.com/Amayyas/ChessTrainer/compare/v2.6.0...v2.7.0) (2026-11-13)


### Features

* **engine:** push Novice down to about 750 ([c923efe](https://github.com/Amayyas/ChessTrainer/commit/c923efea7ebe06b08a00cf041abff2f5e5248101))
* **engine:** set the two lowest levels on their measured Elo ([54753f1](https://github.com/Amayyas/ChessTrainer/commit/54753f102b07e07133e5ea0a1f47d46501643456))
* **engine:** weaken the two lowest levels below Stockfish's floor ([81580a5](https://github.com/Amayyas/ChessTrainer/commit/81580a51261890bb552725dbc21bacbb8313a732))
* **engine:** weaken the two lowest levels below Stockfish's floor ([6932a8f](https://github.com/Amayyas/ChessTrainer/commit/6932a8f5673e694bf0e67061c954ca037f740f21))


### Bug Fixes

* clear Semgrep's open findings on main ([123c39b](https://github.com/Amayyas/ChessTrainer/commit/123c39bb474e8c7169939cd56653b39e60557b44))
* **deps:** update ip-address to 10.7.5 ([e25342d](https://github.com/Amayyas/ChessTrainer/commit/e25342d631f7d972224aa0c0f1baefd4daca0724))
* **engine:** describe each level by what it actually does ([e971625](https://github.com/Amayyas/ChessTrainer/commit/e971625b484a7ef9d392163b8ad68689175a23e3))
* **monitoring:** report deploy previews under their own environment ([40acdd2](https://github.com/Amayyas/ChessTrainer/commit/40acdd25e2a14ac17a8aa1b70dc71df9caf17618))
* **monitoring:** report deploy previews under their own environment ([990453f](https://github.com/Amayyas/ChessTrainer/commit/990453f1e559075cd8931b8b1e721325c0b779f3))
* **scripts:** keep a line's move when Stockfish reports it without a pv ([252f163](https://github.com/Amayyas/ChessTrainer/commit/252f1639d2b01037ada3b1d975a4dac582dc7639))
* **scripts:** print a bound, not a figure, below an out-of-band link ([d494004](https://github.com/Amayyas/ChessTrainer/commit/d494004fd2391288aac354dca8e2f814fea6d51b))

## [2.6.0](https://github.com/Amayyas/ChessTrainer/compare/v2.5.0...v2.6.0) (2026-10-29)


### Features

* **auth:** check the chosen username on the sign-up form ([02843f7](https://github.com/Amayyas/ChessTrainer/commit/02843f7a9243e5c2bc2dba799d61545d72204eec))
* **board:** read the boards to a screen reader ([ee7339d](https://github.com/Amayyas/ChessTrainer/commit/ee7339d71e547f0cdd3f5655576c143d81474dbf))
* **board:** read the boards to a screen reader ([f2fd00d](https://github.com/Amayyas/ChessTrainer/commit/f2fd00dff23eed0ab6c02c234afb7137b5a6a9a5))
* **board:** say a position, a move and a hunt in words ([d8bcf77](https://github.com/Amayyas/ChessTrainer/commit/d8bcf775a96214ffeb3c8712d7ad4322bfb74b76))
* **csp:** let the site load players' photos from Supabase Storage ([306371f](https://github.com/Amayyas/ChessTrainer/commit/306371fe9138120a419a4a988d19191f5f60a70d))
* **db:** accept accented usernames and say whether one is free ([ca35a85](https://github.com/Amayyas/ChessTrainer/commit/ca35a851d8fb00b1dc052a7b1b7936ae1b5394b9))
* **db:** store a checked profile photo and take it down on reports ([db68863](https://github.com/Amayyas/ChessTrainer/commit/db6886324687463097014a897d6eae45fe48aa33))
* **functions:** check a profile photo before it is stored ([f8f88ce](https://github.com/Amayyas/ChessTrainer/commit/f8f88cef00740f1ab1c200b78c1cf4d346208ca8))
* **hunt:** read the Piece Hunt's board to a screen reader ([669c8ca](https://github.com/Amayyas/ChessTrainer/commit/669c8ca7e841b6486ffa60605c79aee57834c2ad))
* **leaderboard:** show players' photos and let them be reported ([d004b59](https://github.com/Amayyas/ChessTrainer/commit/d004b5956004daf8cca2102773a6ac183a9401b3))
* **legal:** describe the profile photo in the privacy policy ([5be973e](https://github.com/Amayyas/ChessTrainer/commit/5be973e34a2164b5036f31bbd04bff4fa71303f5))
* profile photos, checked before publication and taken down on reports ([0632b3a](https://github.com/Amayyas/ChessTrainer/commit/0632b3ad3e4d42bea435194e0e162f850a4a4f40))
* **profile:** let a player change their username ([431ea2c](https://github.com/Amayyas/ChessTrainer/commit/431ea2c36dc5db83f13e4ff39b0e42aa38f5e11d))
* **profile:** let a player use a photo from their device as avatar ([6685112](https://github.com/Amayyas/ChessTrainer/commit/66851123f45ce43629f31a32d09ad714f23a01b9))
* **seo:** publish llms.txt, built from the pages the sitemap lists ([6de64d0](https://github.com/Amayyas/ChessTrainer/commit/6de64d068d6a06f93a16526f309fcf30cabafb6b))


### Bug Fixes

* **auth:** ignore a username answer about a name since changed ([f86388a](https://github.com/Amayyas/ChessTrainer/commit/f86388ac9a32ec22de5e2481fb5c95157a179921))
* **ci:** drop the braces exception now its advisory is withdrawn ([cc740bc](https://github.com/Amayyas/ChessTrainer/commit/cc740bcf50c3c88ee6e4ac03a64103e784ee0fdb))
* **db:** keep clients off profiles.photo_path despite default grants ([dab091a](https://github.com/Amayyas/ChessTrainer/commit/dab091af28f57bce4a342d7f2dcdaf4e98924a93))
* **db:** rename usernames the new rule refuses before enforcing it ([144f818](https://github.com/Amayyas/ChessTrainer/commit/144f8188994086c6997ec33b077efdb2236c5337))
* **db:** restore a wrongly reported photo in one step, and requeue it ([6981a7f](https://github.com/Amayyas/ChessTrainer/commit/6981a7f951ad82e41b0397b39ad8937c6ce8681c))
* **db:** run the policy tests under Supabase's default grants ([4b5bb41](https://github.com/Amayyas/ChessTrainer/commit/4b5bb41b4158c1cbc3af8aec4119c84796db8563))
* **deps:** clear the audit gate's three blocking findings ([45b2c0f](https://github.com/Amayyas/ChessTrainer/commit/45b2c0f2ba55bfde4e4b573b54e029f6016615e4))
* **deps:** lift Lighthouse CI's puppeteer-core past the zod advisory ([0301f6b](https://github.com/Amayyas/ChessTrainer/commit/0301f6bfd295035c028f191c4f0fec666f59158c))
* **deps:** take body-parser 1.20.9 under Lighthouse CI ([a9dfc3c](https://github.com/Amayyas/ChessTrainer/commit/a9dfc3ca68962f805745dd7ff8cc78c94fd2b100))
* **hunt:** never refill the board under the champion ([8dbe26d](https://github.com/Amayyas/ChessTrainer/commit/8dbe26d5982086e71c474f57a8e581798eaba738))
* **hunt:** never refill the board under the champion ([4f9f964](https://github.com/Amayyas/ChessTrainer/commit/4f9f964e9b6b6c98d749ee34719e26ded4a48392))
* **netlify:** answer /.well-known/ with a 404, not the app ([495d226](https://github.com/Amayyas/ChessTrainer/commit/495d22697d6231806907bf4ae4f394a250dd08a3))
* **photo:** delete the files before the pointer, and cap the body as it is read ([00bbc84](https://github.com/Amayyas/ChessTrainer/commit/00bbc84f01c23315c5e77d62299a7644c3238b8c))
* **profile:** clear a failed rename's message when a retry succeeds ([2e23f19](https://github.com/Amayyas/ChessTrainer/commit/2e23f190b0195074f24fefceb9a915751207d869))
* **profile:** write a checked photo onto the current profile, not a stale copy ([94fc5f2](https://github.com/Amayyas/ChessTrainer/commit/94fc5f2f17700da611d2533ea25641bd92ea544d))
* **seo:** escape a backslash in llms.txt link text ([2dd9d51](https://github.com/Amayyas/ChessTrainer/commit/2dd9d518feafbbff23ff26a1c3e446a3f1a9f144))
* **seo:** publish llms.txt, and answer /.well-known/ with a 404 ([b913376](https://github.com/Amayyas/ChessTrainer/commit/b9133765a1d355b25929c915fe8b2c83dce203a6))

## [2.5.0](https://github.com/Amayyas/ChessTrainer/compare/v2.4.0...v2.5.0) (2026-10-22)


### Features

* **auth:** set the account screens in the newsprint style ([629fc95](https://github.com/Amayyas/ChessTrainer/commit/629fc959177ad6e89aa1f1f85e375259c307ea28))
* **battle:** set the battle as a column beside the board ([6ceecf0](https://github.com/Amayyas/ChessTrainer/commit/6ceecf02924b2074951bdbdf7ca401622c28f717))
* **board:** draw every board with chessground, as a printed diagram ([8259853](https://github.com/Amayyas/ChessTrainer/commit/825985355dff4ad7399fff8ebfada40301cffd36))
* **board:** draw the game boards with chessground, as a printed diagram ([e7ac562](https://github.com/Amayyas/ChessTrainer/commit/e7ac562d4f367835adf05b1826f89c559a6bdfe4))
* **board:** let the player turn the squares plain ([8e73c10](https://github.com/Amayyas/ChessTrainer/commit/8e73c10f8f17d21c3044f6043049ae1fea86a8b6))
* **board:** play the boards from the keyboard ([dcd1c84](https://github.com/Amayyas/ChessTrainer/commit/dcd1c84b689310eeba453d888f4022dd0acc68c1))
* **board:** read a move typed in French notation, or square to square ([7bb9a70](https://github.com/Amayyas/ChessTrainer/commit/7bb9a7057ba92332e6b2bb31c7c314844b3e8187))
* **brand:** draw the favicon and the social image in ink on paper ([b12f4a0](https://github.com/Amayyas/ChessTrainer/commit/b12f4a0143f4f6229057bd644c9d53d2eba10380))
* **coach:** mark the best move with a star, and faults in the rubric ([4ca97fc](https://github.com/Amayyas/ChessTrainer/commit/4ca97fce073f9886d21ecedaadcbdc648cfd147c))
* **coach:** set the coach as a column beside its diagram ([3c2e246](https://github.com/Amayyas/ChessTrainer/commit/3c2e24600d9b1a102511668364b5ae79d7fdeebe))
* **design:** add the newsprint palette, type scale and durations ([3550730](https://github.com/Amayyas/ChessTrainer/commit/35507306af9c4e67aa676c5b887a4b17953fc4a7))
* **design:** set the interface in Newsreader ([48502a6](https://github.com/Amayyas/ChessTrainer/commit/48502a69c3a33112a526ffe7f481078ee9a726b1))
* **fonts:** bring the italic back for captions ([74ad002](https://github.com/Amayyas/ChessTrainer/commit/74ad0026fa0ef1deb1db05d5a8ae78d85794fb53))
* **fonts:** self-host the chess figurines and grade signs ([45ce0f9](https://github.com/Amayyas/ChessTrainer/commit/45ce0f950cc648f2a97e3405eb400b6e39ec8089))
* **home:** set the dashboard as a results page ([9b3c670](https://github.com/Amayyas/ChessTrainer/commit/9b3c67045dcafe0b7d3009ceb5f6734132400366))
* **home:** set the landing as a front page ([206a1be](https://github.com/Amayyas/ChessTrainer/commit/206a1be9c36fcf5eb419e5f7b068f887f94638fa))
* **hunt:** set the piece hunt as a column beside the board ([3b38a9f](https://github.com/Amayyas/ChessTrainer/commit/3b38a9f32fff53e3cb9c533cb5efa6bf7adb2021))
* **hunt:** set the Piece Hunt on chessground, as the other boards ([3242ed8](https://github.com/Amayyas/ChessTrainer/commit/3242ed85f4d65bf1e631d617ac0df042692592a3))
* **i18n:** write numbers the French way ([3ef8a54](https://github.com/Amayyas/ChessTrainer/commit/3ef8a5493095229d2fd4113347f01797f8100258))
* **layout:** set the head of every page as a newspaper's masthead ([cb24951](https://github.com/Amayyas/ChessTrainer/commit/cb249518fd01424e6e9975510dc8893723ce6bd3))
* **leaderboard:** set the leaderboard as a results table ([d7da6ce](https://github.com/Amayyas/ChessTrainer/commit/d7da6ceb60d87b9a16318a91189e1d248482ba23))
* **notation:** write moves in figurines ([0adc6a7](https://github.com/Amayyas/ChessTrainer/commit/0adc6a768644bd4160986ae51b624903b0cf72fa))
* **pages:** set the legal pages, the not-found page and the error screens ([c41789f](https://github.com/Amayyas/ChessTrainer/commit/c41789f7254f2f82abc509ddec3c8ff88f01487a))
* **profile:** set the profile as two ruled columns ([cc6fdb3](https://github.com/Amayyas/ChessTrainer/commit/cc6fdb3dfd8a7176970e91ba470de417fcd24db0))
* **puzzle:** set the puzzles as a column beside the board ([0ee59d2](https://github.com/Amayyas/ChessTrainer/commit/0ee59d225544912df3315230e1a947812b62236f))


### Bug Fixes

* **a11y:** draw the focus ring in the rubric ([b2abb62](https://github.com/Amayyas/ChessTrainer/commit/b2abb626c2f08ed03a1744c0843d0270ff8bb5a9))
* **battle:** say in the status line when the engine stops answering ([43aa639](https://github.com/Amayyas/ChessTrainer/commit/43aa6397a1003b1141e8c286a848a4210b535dcd))
* **board:** close the promotion choice when the board stops taking moves ([8bb1eb1](https://github.com/Amayyas/ChessTrainer/commit/8bb1eb18b588725adb3cc583daad4f265120fd26))
* **board:** compare the last move and the arrows by value ([afbd237](https://github.com/Amayyas/ChessTrainer/commit/afbd2377dbc81bb367880662abbf89cc909c5644))
* **board:** give a move the board does not play back its whole state ([b7e765d](https://github.com/Amayyas/ChessTrainer/commit/b7e765daf2275144afbf2cb90e68e1220b270bd5))
* **board:** keep a square's marks under the ones a selection adds ([c556dd3](https://github.com/Amayyas/ChessTrainer/commit/c556dd33b96388cd9c72a007886a1d081d72ca4f))
* **coach:** centre the evaluation gauge's bar over its figures ([5cd0ac8](https://github.com/Amayyas/ChessTrainer/commit/5cd0ac834121778024ee95e6fae839a118a2234d))
* **coach:** keep a grade sign's own size whatever size it is given ([0b295e4](https://github.com/Amayyas/ChessTrainer/commit/0b295e4bb3dcbe636addf4b435bb983e83f79582))
* **coach:** keep the key's star and ticks a size smaller than its marks ([0aa1a79](https://github.com/Amayyas/ChessTrainer/commit/0aa1a79c672f488affd30aa6160d1e5e046d5d3b))
* **coach:** say a check in the coach's live state line ([7eff6ae](https://github.com/Amayyas/ChessTrainer/commit/7eff6ae04c6dab91f197da882383e726ed05d98f))
* **design:** set the text that names no size on the type scale ([148265c](https://github.com/Amayyas/ChessTrainer/commit/148265c394141082a4aa4c8a166e7e5ef50cd576))
* **hunt:** hand the board a new position only when it changes ([17743cf](https://github.com/Amayyas/ChessTrainer/commit/17743cf14fa151f4bb3675f2ea8a92ef64b37936))
* **hunt:** stop the hunt board's glide when the reader asks for less motion ([f7dfcc0](https://github.com/Amayyas/ChessTrainer/commit/f7dfcc0a274e80f524925b11eb21035c770d3395))
* **i18n:** round an evaluation's size before giving it its sign ([85ce770](https://github.com/Amayyas/ChessTrainer/commit/85ce7705e975ecb68f0cc26c01cb9f9c077f18fd))
* **layout:** keep the footer out of sight while a page loads ([cea0b91](https://github.com/Amayyas/ChessTrainer/commit/cea0b91637ae6701486a1b9937414c8d50a34713))
* **notation:** draw figurines as their face cuts them, in bold or italic text ([6b95915](https://github.com/Amayyas/ChessTrainer/commit/6b959154785d11de623c1d9e5bbf60e0f907faad))
* **profile:** write a falling accuracy trend with a true minus ([68cad0b](https://github.com/Amayyas/ChessTrainer/commit/68cad0b540ad6b87baebf41e7374f294f9398c74))
* **ui:** keep a link in an alert readable, and set alerts and links in one place ([01c885c](https://github.com/Amayyas/ChessTrainer/commit/01c885c848148a446a52e75101beb2fb4a46f612))
* **ui:** merge classes with the tailwind-merge made for Tailwind 3 ([f1c5b2d](https://github.com/Amayyas/ChessTrainer/commit/f1c5b2d71bbb7a13987f6c35e10d7a22fa35e4dd))


### Performance

* **app:** drop framer-motion and the route transitions ([708987f](https://github.com/Amayyas/ChessTrainer/commit/708987f6042b602549878ba3cc7bc976e7a72879))
* **board:** do not hand chessground the config it was just made with ([dd5f13b](https://github.com/Amayyas/ChessTrainer/commit/dd5f13b3424408b5cb4358fd73d6dbb3daff4c7c))
* **fonts:** measure the fallbacks at the pages' sizes, with italics and a medium ([c819137](https://github.com/Amayyas/ChessTrainer/commit/c819137d0a5c6c2d1de483df84dc9ab067c5ffbf))
* **fonts:** preload Newsreader and give its fallbacks matching metrics ([7c507d3](https://github.com/Amayyas/ChessTrainer/commit/7c507d39b3dd3109fd3c187975488370b5c437d9))
* **fonts:** set the italic from its static regular, a third of the weight ([d1b53ed](https://github.com/Amayyas/ChessTrainer/commit/d1b53edb70a9b2d491f741ea4f668895cbdd9fc4))
* **home:** fetch the diagram's board once the page has loaded ([d2d9d36](https://github.com/Amayyas/ChessTrainer/commit/d2d9d36dcd823ba58e70e6312bf7a376593fbd5c))


### Refactoring

* **board:** drop react-chessboard and what only it needed ([16dfda7](https://github.com/Amayyas/ChessTrainer/commit/16dfda7534ebbb3b672f46677bc87b13fa2d53d7))
* **board:** keep chessground's lifecycle in one hook ([7c89bb6](https://github.com/Amayyas/ChessTrainer/commit/7c89bb613e229a61e0f44a8132add59ff8af2317))
* **board:** keep one list of examples, and pin the line the player reads ([3401962](https://github.com/Amayyas/ChessTrainer/commit/3401962a9fac1d9ae5e18e676c0a4912fbec8800))
* **board:** lift the keyboard field out of the move input ([472bc15](https://github.com/Amayyas/ChessTrainer/commit/472bc15b1c8e534a3b1ec01a0e2c2f52c7fb16cb))
* **board:** read the pieces off a FEN in one place ([2c9da08](https://github.com/Amayyas/ChessTrainer/commit/2c9da0860588aee9ab09a1ccf18492288ee04ed5))
* **board:** write the field's examples from the letters it reads ([2a5c45a](https://github.com/Amayyas/ChessTrainer/commit/2a5c45af08be48707b06e2e8fe8d923bb77f0ee2))
* **brand:** draw the social image from the site's own words ([a75cad3](https://github.com/Amayyas/ChessTrainer/commit/a75cad3f8921ffd0df196f9c92cecfac55efb9e5))
* **design:** offer the type scale and no other size ([2ff34cb](https://github.com/Amayyas/ChessTrainer/commit/2ff34cbaac05051862772ef6d25cd02c9626725a))
* **design:** remove the shadcn colour bridge ([1257e8d](https://github.com/Amayyas/ChessTrainer/commit/1257e8d730e42b3003595315378c6d0391e532c8))
* **design:** retire the previous palette ([1841cd0](https://github.com/Amayyas/ChessTrainer/commit/1841cd0adc09a8abb21aefadcb317e2b3aca29cc))
* **fonts:** leave the italic out until something is set in it ([6563c5b](https://github.com/Amayyas/ChessTrainer/commit/6563c5b770f28b0762e4197ac54e942dde31ac03))
* **home:** hold the landing's diagram and caption to its sample game ([332fc1d](https://github.com/Amayyas/ChessTrainer/commit/332fc1d8a52e3abe1820063b4c1fef6be777ab9e))
* **hunt:** keep the champion's squares against the champion too ([e23f4c4](https://github.com/Amayyas/ChessTrainer/commit/e23f4c43044098e28fa36202c04fdea2823217c3))
* **landing:** remove the Aurora gradient background ([59468ca](https://github.com/Amayyas/ChessTrainer/commit/59468ca1938d4c2bd29ebaca5d0820b71e956fd6))
* **notation:** drop frenchSan, which nothing calls ([42975d1](https://github.com/Amayyas/ChessTrainer/commit/42975d14b339f8470ef6cfae66e0c03477372963))
* **pages:** name the section ids in English ([1e9a186](https://github.com/Amayyas/ChessTrainer/commit/1e9a186c9b2320e93d539d88e75ae90fde0f51cc))
* **ui:** draw dialogs and sheets without lucide or entrance animations ([696f758](https://github.com/Amayyas/ChessTrainer/commit/696f75836430603e2953d4d6a932dec7c4a40385))
* **ui:** remove the card shadows ([46fd4fc](https://github.com/Amayyas/ChessTrainer/commit/46fd4fc041ae49300b56865ff86ce7f0347097a2))
* **ui:** replace the shadcn badge with a newsprint tag ([1bedb4b](https://github.com/Amayyas/ChessTrainer/commit/1bedb4b5bfd80d23f93bcee2c17fbc81936fb778))
* **ui:** replace the shadcn button with a newsprint one ([a748a57](https://github.com/Amayyas/ChessTrainer/commit/a748a5751cb4aed54364f2fec4c3181fb754ac09))
* **ui:** replace the shadcn card with a ruled box ([3afa9d9](https://github.com/Amayyas/ChessTrainer/commit/3afa9d9861e483cf8e35f4e252f8451acf77e71e))
* **ui:** restyle tabs, toggle groups and the page header ([e14e0d3](https://github.com/Amayyas/ChessTrainer/commit/e14e0d3b4dcffa07b60fac202c38a78eb0a6e1d4))
* **ui:** set a box score's row from its figures unless told otherwise ([34e5c62](https://github.com/Amayyas/ChessTrainer/commit/34e5c62b33893ee50c884fad0c95d097abc7b117))
* **ui:** set every box score with one component ([eff8fb2](https://github.com/Amayyas/ChessTrainer/commit/eff8fb2d4363dc4cebb770e7144a2d62555f19a7))
* **ui:** set the remaining button-shaped links as buttons ([d35843e](https://github.com/Amayyas/ChessTrainer/commit/d35843e18879280d4b11d1944bd55e0a5de24261))
* **ui:** set the rubric block in one place ([b3dd0e7](https://github.com/Amayyas/ChessTrainer/commit/b3dd0e75fd74729f6fcf8e3c1a0f1ab27cc32d41))

## [2.4.0](https://github.com/Amayyas/ChessTrainer/compare/v2.3.2...v2.4.0) (2026-10-07)


### Features

* **security:** enforce the Content-Security-Policy ([3dab731](https://github.com/Amayyas/ChessTrainer/commit/3dab73183418afb97af99edfa30915ece9435301))
* **security:** enforce the Content-Security-Policy ([f695566](https://github.com/Amayyas/ChessTrainer/commit/f695566e2f6ee34735e87e50ba7d9135c2ef852f))


### Bug Fixes

* **ci:** key audit advisories by package as well as id ([66e4de2](https://github.com/Amayyas/ChessTrainer/commit/66e4de2861f5b5a532eb773c10ad95c798fe9145))
* **ci:** reject impossible exception dates and stale non-blocking matches ([0a0d915](https://github.com/Amayyas/ChessTrainer/commit/0a0d915ade3db1f7680539d1eac4b8c4cf4152b2))
* **e2e:** drop stale encoding headers from the rewritten worker script ([b31ad92](https://github.com/Amayyas/ChessTrainer/commit/b31ad9259eb5f6784716bbdfc0edcaa449be4233))
* **e2e:** stop dropping headers after a commented table line ([38e86fe](https://github.com/Amayyas/ChessTrainer/commit/38e86fe65c2b22b69b415fa0a7c9d8b4e442419e))
* **monitoring:** stop sending Sentry a session on every page load ([3640f2f](https://github.com/Amayyas/ChessTrainer/commit/3640f2f2d3d4ff4e8c97f0f87221122f5cdf71a1))
* **monitoring:** stop sending Sentry a session on every page load ([a839cee](https://github.com/Amayyas/ChessTrainer/commit/a839cee37bc968cd42f40a15a1624c2fd83c7236))


### Refactoring

* **e2e:** build the CSP listener without interpolating into code ([f497900](https://github.com/Amayyas/ChessTrainer/commit/f4979001efd47bb88a5094fe86f38f0da1a595b0))

## [2.3.2](https://github.com/Amayyas/ChessTrainer/compare/v2.3.1...v2.3.2) (2026-10-01)


### Bug Fixes

* **seo:** give each indexable route a head of its own before any JS runs ([5c0a686](https://github.com/Amayyas/ChessTrainer/commit/5c0a686303c632908279b13346ef5e4ed89c56d7))
* **seo:** give each indexable route a head of its own before any JS runs ([1e6b903](https://github.com/Amayyas/ChessTrainer/commit/1e6b903c7b893f9c83be34ed90268db895adf278))

## [2.3.1](https://github.com/Amayyas/ChessTrainer/compare/v2.3.0...v2.3.1) (2026-09-25)


### Bug Fixes

* make the deploy verification able to fail, and fix what it caught ([ef9841e](https://github.com/Amayyas/ChessTrainer/commit/ef9841e637d6355a2bdf19cdfbf50ba91931610f))
* **netlify:** stop the catch-all from overwriting the asset cache ([b696e17](https://github.com/Amayyas/ChessTrainer/commit/b696e1744f0d57958587f4ad89de1a6a4d275234))
* **scripts:** close #root by its own tag, and watch the engine's cache ([6f69db5](https://github.com/Amayyas/ChessTrainer/commit/6f69db52bdbb5a10ef4b473203ad9cd446b4e50d))
* **scripts:** tell the shell from the landing by #root, not the title ([0004bfe](https://github.com/Amayyas/ChessTrainer/commit/0004bfeec5c92e8058c157388e19190c4127cde1))

## [2.3.0](https://github.com/Amayyas/ChessTrainer/compare/v2.2.0...v2.3.0) (2026-09-15)


### Features

* **home:** give the landing band an inverted palette and real buttons ([94433b2](https://github.com/Amayyas/ChessTrainer/commit/94433b258534942d3594d2ef50f004c8a31f1e90))
* **layout:** give every page the site footer, not just the landing ([eba1e9b](https://github.com/Amayyas/ChessTrainer/commit/eba1e9b03f894c9083a7742e71445f2122a7221e))
* **layout:** one site footer, on every page ([b16e802](https://github.com/Amayyas/ChessTrainer/commit/b16e80269a40fb0350b3a749738cb52c027a96c1))
* **nav:** open the whole navigation from the mobile bottom bar ([cf0d92d](https://github.com/Amayyas/ChessTrainer/commit/cf0d92d522790fd99577a36c142ea19fe27a1c31))
* **puzzle:** make the mode switch a real set of tabs ([1a34b77](https://github.com/Amayyas/ChessTrainer/commit/1a34b77da989f80082470a9139925c2e5003001c))
* **ui:** migrate the design system to shadcn/ui ([b943374](https://github.com/Amayyas/ChessTrainer/commit/b9433746ba3a18dc21f93bca3df116bc9f45bff6))


### Bug Fixes

* **layout:** make the footer a real landmark, and cover it with a test ([cd89824](https://github.com/Amayyas/ChessTrainer/commit/cd89824009f8bb7f26af5dcd8166e4457babebae))
* **layout:** pin the footer to the bottom of short pages ([7bbd2d2](https://github.com/Amayyas/ChessTrainer/commit/7bbd2d27324246a9c2e517e35e365888603753e3))
* **ui:** repair what the review found, starting with every button's hover ([9821497](https://github.com/Amayyas/ChessTrainer/commit/9821497b2663fe18ddee961d3fbaf8b9149c0f79))


### Refactoring

* **battle:** make the pre-game settings drivable from the keyboard ([be5496c](https://github.com/Amayyas/ChessTrainer/commit/be5496ce09365cec3f86dd808322261e10133e03))
* **layout:** move the legal links out of the sidebar into the page footer ([79f4369](https://github.com/Amayyas/ChessTrainer/commit/79f4369a6601973f0c6c886e4a06a409db531c5a))
* **leaderboard:** make the filters drivable from the keyboard ([5145e4e](https://github.com/Amayyas/ChessTrainer/commit/5145e4e8db76d8c8fbd970bef0dd4f0bf346f419))
* **nav:** give the sidebar the design system's button and a real rule ([b1319e4](https://github.com/Amayyas/ChessTrainer/commit/b1319e42eaff076ccede057f7e7419f8dff55570))
* **ui:** finish the single-choice groups on the remaining pages ([aca3b13](https://github.com/Amayyas/ChessTrainer/commit/aca3b1379c877dd611356b5813de849362dfa7f6))
* **ui:** move the card, the badge and the dialog onto shadcn ([1c72e66](https://github.com/Amayyas/ChessTrainer/commit/1c72e662d512b9f6b780c15101ccd51e1bb862b5))
* **ui:** rebuild the button on the shadcn structure ([261855a](https://github.com/Amayyas/ChessTrainer/commit/261855aaa6c3d46754fe9bff9c246074ae781897))

## [2.2.0](https://github.com/Amayyas/ChessTrainer/compare/v2.1.0...v2.2.0) (2026-09-11)


### Features

* **engine:** recalibrate battle levels 1 and 2 ([8196ebd](https://github.com/Amayyas/ChessTrainer/commit/8196ebd5fd49c36d0657b9032faec1d74aab23c7))
* **engine:** recalibrate battle levels 1 and 2 (SF18 stage 3) ([a9e8567](https://github.com/Amayyas/ChessTrainer/commit/a9e8567eda0495e8139657532a2ec2c426f03c68))
* **progression:** remember which puzzles have been solved ([f2c2a67](https://github.com/Amayyas/ChessTrainer/commit/f2c2a67cb2c32b40f9997070fbb6bd01d554ad36))
* **puzzle:** add a free practice mode ([8d6b973](https://github.com/Amayyas/ChessTrainer/commit/8d6b973e8093692e2061c5507596242d46478e2c))
* **puzzle:** draw the daily series from unseen puzzles first ([7b7ad7a](https://github.com/Amayyas/ChessTrainer/commit/7b7ad7af943fd9751ebd3f4b477e8b617c7e4517))
* **puzzle:** free practice mode ([b6fcf06](https://github.com/Amayyas/ChessTrainer/commit/b6fcf06c46a0c40502f37e1ae71376e9af6fdc9d))
* **puzzle:** give tactical motifs their own French labels ([e9afa36](https://github.com/Amayyas/ChessTrainer/commit/e9afa3632fed8e6f325e3fa5cb44d4b892c37e05))
* **puzzle:** import puzzles from the Lichess Open Database ([14a047d](https://github.com/Amayyas/ChessTrainer/commit/14a047df2cf38303c0be5949ffe0f71aa006ee80))
* **puzzle:** spread the daily series across the rating range ([3beec66](https://github.com/Amayyas/ChessTrainer/commit/3beec66ebbf562b1393f3ca87e8ad6b66657cd3f))


### Bug Fixes

* **puzzle:** accept an alternative mating move on the final ply ([2e28903](https://github.com/Amayyas/ChessTrainer/commit/2e2890315b292c878163448b9bdd29ffa61bd811))


### Refactoring

* **puzzle:** move solve recording into usePuzzleSession ([59df0ed](https://github.com/Amayyas/ChessTrainer/commit/59df0eda9e14b69eaf612eae29e249f8d81a3f40))
* **puzzle:** move the streak helpers out of dailySet ([2414912](https://github.com/Amayyas/ChessTrainer/commit/2414912c937d0f78c8a1cb30c89f80d68cf340d1))

## [2.1.0](https://github.com/Amayyas/ChessTrainer/compare/v2.0.1...v2.1.0) (2026-09-09)


### Features

* **engine:** calibrate battle difficulty with Stockfish 18's UCI_Elo ([bdf84e9](https://github.com/Amayyas/ChessTrainer/commit/bdf84e9869efc46b747402deb6b809b5d6fe5460))

## [2.0.1](https://github.com/Amayyas/ChessTrainer/compare/v2.0.0...v2.0.1) (2026-09-07)


### Bug Fixes

* **ci:** let release-please use a PAT so CI runs on the release PR ([fe52b9f](https://github.com/Amayyas/ChessTrainer/commit/fe52b9fd247f748b585f42c74adbbc3c08c41a12))
* **ci:** stop Prettier checking the release-please CHANGELOG ([a0080f3](https://github.com/Amayyas/ChessTrainer/commit/a0080f3930dda26089c29e575ddc86f0cb69704e))
* **ci:** unblock the release-please PR ([19818b4](https://github.com/Amayyas/ChessTrainer/commit/19818b43e5bd6c664ac3bf7fdc1a0d705381fba8))
* **scripts:** address the two CodeQL findings in the new scripts ([5c9f342](https://github.com/Amayyas/ChessTrainer/commit/5c9f3420eb7ad23a1786885626c0034ee74f421f))


### Refactoring

* **scripts:** share the Postgres bring-up, fix rls-db.sh's initdb race ([0d8931e](https://github.com/Amayyas/ChessTrainer/commit/0d8931eacfec2d9fd05aae36d6ed48dbe7ee3bd3))
