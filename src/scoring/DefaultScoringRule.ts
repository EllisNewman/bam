import { ScoringRule, Combination } from './ScoringRule';
import { studentNameMap } from '../index';

export class DefaultScoringRule implements ScoringRule {
    getBasicScore(combination: Combination): number {
        const student = studentNameMap.get(combination.studentName);
        if (!student) return 0;

        // 基础分数：根据名字长度计算
        const nameLength = combination.tiles.length;
        switch (nameLength) {
            case 2:
                return 30;  // 二字名字基础分
            case 3:
                return 50;  // 三字名字基础分
            case 4:
                return 90;  // 四字名字基础分
            default:
                return 0;   // 其他情况（不应该出现）
        }
    }

    getBonusScore(combinations: Combination[]): number {
        if (combinations.length < 2) return 0;

        const schools = new Map<string, number>();
        
        // 统计每个学校的组合数量
        combinations.forEach(combo => {
            const student = studentNameMap.get(combo.studentName);
            if (student) {
                schools.set(student.school, (schools.get(student.school) || 0) + 1);
            }
        });

        let totalBonus = 0;

        // 计算每个学校的奖励分数
        schools.forEach((count, school) => {
            if (count >= 2) {
                // 基础奖励20分，每多一个同校组合加10分
                const bonus = 20 + (count - 2) * 10;
                totalBonus += bonus;
            }
        });

        return totalBonus;
    }
} 