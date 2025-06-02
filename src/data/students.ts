import * as fs from 'fs';
import * as path from 'path';

// 学生数据接口
export interface Student {
    id: number;
    name: string;
    school: string;
}

// 加载学生数据
export const studentsData: Student[] = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../resources/students.json'), 'utf-8')
);

// 创建一个Map用于快速查找学生数据
export const studentNameMap = new Map<string, Student>();
studentsData.forEach(student => {
    studentNameMap.set(student.name, student);
}); 