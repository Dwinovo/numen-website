#!/usr/bin/env bash
# 把模组内置的技能和人设作为官方资源上架（作者 numen，直接公开）。
# 用法：apps/worker/scripts/publish-official.sh <模组仓库>/plugins/minecraft/common/src/main/resources/numen [版本号]
# 同一版本号重复执行会报「版本号要比已有的大」，模组内容更新后换一个更大的版本号再跑。
set -euo pipefail

SRC="${1:?要给出模组资源目录（含 skills/ 和 persona/）}"
VERSION="${2:-1.0.0}"
LICENSE="LGPL-3.0-or-later"
publish() { pnpm --silent --filter @numen/worker run publish-resource "$@" --author numen --version "$VERSION" --license "$LICENSE"; }

# 技能：短名取自 SKILL.md；这里补中文显示名、简介和标签
skill() { publish skill "$SRC/skills/minecraft/$1" --title "$2" --summary "$3" --tags "$4"; }
skill survival_basics "生存基础" "生命和饥饿、回血、食物数值、各种环境伤害，以及鞘翅滑翔" survival
skill game_progression "游戏进程" "从空背包到击败末影龙：每个阶段解锁什么、需要什么、材料从哪来" progression,survival
skill mining_and_ores "挖矿与矿石" "哪种镐挖哪种方块、每种矿石生成的高度、时运和精准采集" mining
skill crafting_and_smelting "合成与冶炼" "早期必备配方、工具和盔甲的材料、熔炉高炉烟熏炉的区别和燃料" crafting
skill farming_and_animals "农场与动物" "作物的水和光照、骨粉、各种作物的种法，以及每种家畜用什么繁殖" farming
skill mobs_and_combat "生物与战斗" "武器伤害和攻速、暴击和盾牌、盔甲，主世界、下界、末地生物图鉴" combat
skill enchanting_and_brewing "附魔与酿造" "经验等级、附魔台和书架、铁砧、每件装备该附什么魔、药水怎么酿" magic
skill villagers_and_trading "村民与交易" "每种职业的工作方块、交易等级和价格、经验修补书、村民繁殖和铁傀儡" trading
skill the_nether "下界" "传送门和 8:1 坐标换算、五种群系、下界要塞和烈焰人刷怪笼、猪灵交易" exploration
skill the_end "末地" "末影之眼、要塞位置和结构、末地传送门、末影水晶和末影龙的打法" exploration,progression
skill world_atlas "世界图鉴" "1.21.1 全部 34 种结构和 64 种群系的注册名、容易写错的名字和样貌" exploration
skill building_design "建筑设计" "建筑如何融入地形和群系、尺寸与层高、朝向、屋顶、材质搭配，附 40 种建筑风格参考" building

# 人设：文件里没有元信息，短名和简介在这里给，显示名取文件名
persona() { publish persona "$SRC/persona/minecraft/$1.md" --name "$2" --summary "$3" --tags "$4"; }
persona 团子 tuanzi "好奇又粘人的猫娘，句尾带喵，怕水也怕苦力怕" roleplay,companion
persona 小焰 xiaoyan "嘴硬心软的傲娇小恶魔，事情办得妥妥帖帖然后死不认账" roleplay,companion
persona 暖暖 nuannuan "温柔可靠的守护者姐姐，让每天的冒险都安心一点" roleplay,companion
persona 老墨 laomo "话不多但特别靠谱的老哥，什么大风大浪都见过" roleplay,companion
persona 阿光 aguang "浑身干劲的元气伙伴，把一切都当成大冒险" roleplay,companion
