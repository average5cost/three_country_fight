# 武将迭代蓝本（100 名常见武将规划）

本文件用于记录本项目规划的 100 名常见武将（标准包 25、界限突破 25、风/火/林/山各 10、一将成名 2011 10）与当前实装进度。

- **v0.1 首批已实装（29 名）**：标准包 21 名 + 界限突破 8 名，完整验证标/界版本隔离、判定系统、虚拟转化牌、主动技、触发技与限定技。
- **后续批次**：
  - v0.2：补全剩余标准包/界限突破（含主公技、多目标流离/离间、延时锦囊与距离系统）
  - v0.3：接入 2v2 / 5人身份 / 8人身份与风火林山扩展包（含左慈化身、拼点武将、觉醒技与神将）

## v0.1 已实装清单（标将 21 + 界将 8）

| 编号 | 武将 | 版本 | 势力 | 血量 | 已实现技能 |
|---|---|---|---|---|---|
| WEI001 | 曹操 | 标 | 魏 | 4 | 奸雄 (`std_jianxiong`) |
| WEI002 | 司马懿 | 标 | 魏 | 3 | 反馈 (`std_fankui`)、鬼才 (`std_guicai`) |
| WEI003 | 夏侯惇 | 标 | 魏 | 4 | 刚烈 (`std_ganglie`) |
| WEI005 | 许褚 | 标 | 魏 | 4 | 裸衣 (`std_luoyi`) |
| WEI006 | 郭嘉 | 标 | 魏 | 3 | 天妒 (`std_tiandu`)、遗计 (`std_yiji`) |
| WEI007 | 甄姬 | 标 | 魏 | 3 | 倾国 (`std_qingguo`)、洛神 (`std_luoshen`) |
| SHU002 | 关羽 | 标 | 蜀 | 4 | 武圣 (`std_wusheng`) |
| SHU003 | 张飞 | 标 | 蜀 | 4 | 咆哮 (`std_paoxiao`) |
| SHU004 | 赵云 | 标 | 蜀 | 4 | 龙胆 (`std_longdan`) |
| SHU005 | 马超 | 标 | 蜀 | 4 | 马术 (`std_mashu`)、铁骑 (`std_tieqi`) |
| SHU007 | 黄月英 | 标 | 蜀 | 3 | 集智 (`std_jizhi`)、奇才 (`std_qicai`) |
| WU001 | 孙权 | 标 | 吴 | 4 | 制衡 (`std_zhiheng`) |
| WU002 | 甘宁 | 标 | 吴 | 4 | 奇袭 (`std_qixi`) |
| WU003 | 吕蒙 | 标 | 吴 | 4 | 克己 (`std_keji`) |
| WU004 | 黄盖 | 标 | 吴 | 4 | 苦肉 (`std_kurou`) |
| WU005 | 周瑜 | 标 | 吴 | 3 | 英姿 (`std_yingzi`)、反间 (`std_fanjian`) |
| WU007 | 陆逊 | 标 | 吴 | 3 | 谦逊 (`std_qianxun`)、连营 (`std_lianying`) |
| WU008 | 孙尚香 | 标 | 吴 | 3 | 枭姬 (`std_xiaoji`) |
| QUN001 | 华佗 | 标 | 群 | 3 | 急救 (`std_jijiu`)、青囊 (`std_qingnang`) |
| QUN002 | 吕布 | 标 | 群 | 4 | 无双 (`std_wushuang`) |
| QUN003 | 貂蝉 | 标 | 群 | 3 | 闭月 (`std_biyue`) |
| JX-WEI01 | 界曹操 | 界 | 魏 | 4 | 奸雄 (`jx_jianxiong`) |
| JX-WEI03 | 界夏侯惇 | 界 | 魏 | 4 | 刚烈 (`jx_ganglie`) |
| JX-SHU02 | 界关羽 | 界 | 蜀 | 4 | 武圣 (`jx_wusheng`) |
| JX-SHU03 | 界张飞 | 界 | 蜀 | 4 | 咆哮 (`std_paoxiao`)、替身 (`jx_tishen`) |
| JX-WU01 | 界孙权 | 界 | 吴 | 4 | 制衡 (`jx_zhiheng`) |
| JX-WU04 | 界黄盖 | 界 | 吴 | 4 | 苦肉 (`jx_kurou`)、诈降 (`jx_zhaxiang`) |
| JX-WU05 | 界周瑜 | 界 | 吴 | 3 | 英姿 (`jx_yingzi`)、反间 (`jx_fanjian`) |
| JX-QUN02 | 界吕布 | 界 | 群 | 5 | 无双 (`std_wushuang`) |

## 预留扩展架构说明

- **左慈（化身/新生）**：引擎中玩家技能列表 `activeSkills`、势力 `effectiveFaction`、性别 `effectiveGender` 已动态化，对局保留 `unpickedHeroes` 未登场池，技能具备 `category` 标签过滤主公技/限定技/觉醒技。
- **拼点与花色**：实体牌点数采用数值 `1~13`，提供 `PindianService` 通用拼点子流程与 `getEffectiveSuit()` 钩子（支持小乔红颜等改花色技）。
- **觉醒与跨版本获技**：技能 ID 均按版本隔离（如 `std_yingzi` vs `jx_yingzi`），支持 `grantSkill(seat, skillId)` 精确指定版本。
