import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

const AppDataSource = new DataSource({
  type: 'mysql',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '3306'),
  username: process.env.DATABASE_USERNAME || 'syu9121',
  password: process.env.DATABASE_PASSWORD || 'dgaXQLQP',
  database: process.env.DATABASE_NAME || 'syu9121_db',
  entities: [__dirname + '/entities/*.entity{.ts,.js}'],
  synchronize: false,
});

async function seedMeetings() {
  try {
    await AppDataSource.initialize();
    console.log('✅ 데이터베이스 연결 성공');

    // 1. 회의 생성
    const now = new Date();
    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    const agendaDeadline = new Date(now);
    agendaDeadline.setDate(agendaDeadline.getDate() + 3);

    // 첫 번째 회의 (규정심의위원회)
    await AppDataSource.query(
      `INSERT INTO meetings (title, committeeId, scheduled_at, location, agenda_deadline, status, createdById, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        '2026년 1월 정기 규정심의위원회',
        1, // 규정심의위원회
        nextWeek,
        '본관 3층 회의실',
        agendaDeadline,
        'open',
        1, // admin@syu.ac.kr
        '2026년 1월 정기 규정심의위원회 회의입니다.',
      ],
    );
    console.log('✅ 회의 1 생성 완료');

    // 두 번째 회의 (예산심의위원회)
    const nextMonth = new Date(now);
    nextMonth.setDate(nextMonth.getDate() + 14);
    const agendaDeadline2 = new Date(now);
    agendaDeadline2.setDate(agendaDeadline2.getDate() + 10);

    await AppDataSource.query(
      `INSERT INTO meetings (title, committeeId, scheduled_at, location, zoom_link, agenda_deadline, status, createdById, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        '2026년 2월 예산심의위원회',
        2, // 예산심의위원회
        nextMonth,
        '온라인',
        'https://zoom.us/j/123456789',
        agendaDeadline2,
        'open',
        1, // admin@syu.ac.kr
        '2026년 2월 예산심의위원회 회의입니다.',
      ],
    );
    console.log('✅ 회의 2 생성 완료');

    // 2. 회의 참석자 추가 (회의 1)
    await AppDataSource.query(
      `INSERT INTO meeting_participants (meetingId, userId, role, attendanceStatus, created_at, updated_at)
       VALUES 
         (1, 1, 'chair', 'accepted', NOW(), NOW()),
         (1, 5, 'member', 'pending', NOW(), NOW()),
         (1, 6, 'member', 'pending', NOW(), NOW())`,
    );
    console.log('✅ 회의 1 참석자 추가 완료');

    // 회의 2 참석자 추가
    await AppDataSource.query(
      `INSERT INTO meeting_participants (meetingId, userId, role, attendanceStatus, created_at, updated_at)
       VALUES 
         (2, 1, 'chair', 'accepted', NOW(), NOW()),
         (2, 2, 'member', 'pending', NOW(), NOW()),
         (2, 6, 'member', 'pending', NOW(), NOW())`,
    );
    console.log('✅ 회의 2 참석자 추가 완료');

    // 3. 안건 생성 (회의 1에 대한 안건)
    await AppDataSource.query(
      `INSERT INTO agenda_items (title, summary, meetingId, submittingDepartmentId, createdById, orderNum, status, submitted_at, created_at, updated_at)
       VALUES 
         (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW()),
         (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())`,
      [
        '학칙 개정안',
        '학칙 제10조 개정에 관한 안건입니다.',
        1, // 회의 1
        1, // 부서 1
        5, // user@syu.ac.kr
        1,
        'submitted',
        '장학금 지급 규정 개정안',
        '장학금 지급 규정 개정에 관한 안건입니다.',
        1, // 회의 1
        1, // 부서 1
        5, // user@syu.ac.kr
        2,
        'submitted',
      ],
    );
    console.log('✅ 안건 생성 완료');

    console.log('🎉 모든 테스트 데이터 생성 완료!');
    await AppDataSource.destroy();
  } catch (error) {
    console.error('❌ 에러 발생:', error);
    process.exit(1);
  }
}

seedMeetings();
