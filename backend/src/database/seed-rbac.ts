import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../common/enums';

/**
 * RBAC 테스트 계정 생성 스크립트
 * 3가지 역할(USER, COMMITTEE_MEMBER, ADMIN) 테스트 계정 생성
 */

// 직접 데이터베이스 연결 설정
const dataSource = new DataSource({
  type: 'mysql',
  host: 'localhost',
  port: 3306,
  username: 'syu9121',
  password: 'dgaXQLQP',
  database: 'syu9121_db',
  entities: [__dirname + '/entities/*.entity.{ts,js}'],
  synchronize: false,
});

async function seedRBAC() {
  try {
    await dataSource.initialize();
    console.log('✅ 데이터베이스 연결 성공');

    const userRepo = dataSource.getRepository('UserEntity');
    const departmentRepo = dataSource.getRepository('DepartmentEntity');

    // 부서 확인
    let planningDept = await departmentRepo.findOne({
      where: { name: '기획처' },
    });

    if (!planningDept) {
      planningDept = await departmentRepo.save({
        name: '기획처',
        emailAlias: 'planning',
        isActive: true,
      });
      console.log('✅ 기획처 부서 생성');
    }

    // 1. ADMIN 계정
    const adminEmail = 'admin@syu.ac.kr';
    let admin = await userRepo.findOne({ where: { email: adminEmail } });

    if (!admin) {
      const passwordHash = await bcrypt.hash('admin1234!', 10);
      admin = await userRepo.save({
        email: adminEmail,
        name: '시스템관리자',
        role: UserRole.ADMIN,
        passwordHash,
      });
      console.log('✅ ADMIN 계정 생성: admin@syu.ac.kr / admin1234!');
    } else {
      // 기존 계정 역할 업데이트
      await userRepo.update({ id: admin.id }, { role: UserRole.ADMIN });
      console.log('✅ ADMIN 계정 역할 업데이트: admin@syu.ac.kr');
    }

    // 2. USER 계정 (안건 작성자)
    const userEmail = 'user@syu.ac.kr';
    let user = await userRepo.findOne({ where: { email: userEmail } });

    if (!user) {
      const passwordHash = await bcrypt.hash('user1234!', 10);
      user = await userRepo.save({
        email: userEmail,
        name: '안건작성자',
        role: UserRole.USER,
        passwordHash,
        department: planningDept,
      });
      console.log('✅ USER 계정 생성: user@syu.ac.kr / user1234!');
    } else {
      await userRepo.update({ id: user.id }, { role: UserRole.USER });
      console.log('✅ USER 계정 역할 업데이트: user@syu.ac.kr');
    }

    // 3. COMMITTEE_MEMBER 계정 (위원)
    const memberEmail = 'member@syu.ac.kr';
    let member = await userRepo.findOne({ where: { email: memberEmail } });

    if (!member) {
      const passwordHash = await bcrypt.hash('member1234!', 10);
      member = await userRepo.save({
        email: memberEmail,
        name: '위원회위원',
        role: UserRole.COMMITTEE_MEMBER,
        passwordHash,
      });
      console.log('✅ COMMITTEE_MEMBER 계정 생성: member@syu.ac.kr / member1234!');
    } else {
      await userRepo.update(
        { id: member.id },
        { role: UserRole.COMMITTEE_MEMBER },
      );
      console.log('✅ COMMITTEE_MEMBER 계정 역할 업데이트: member@syu.ac.kr');
    }

    // 4. 기존 admin2 계정도 ADMIN으로 업데이트
    const admin2 = await userRepo.findOne({
      where: { email: 'admin2@syu.ac.kr' },
    });
    if (admin2) {
      await userRepo.update({ id: admin2.id }, { role: UserRole.ADMIN });
      console.log('✅ admin2 계정 역할 업데이트: admin2@syu.ac.kr');
    }

    // 5. 기존 planning 계정을 USER로 변경
    const planning = await userRepo.findOne({
      where: { email: 'planning@syu.ac.kr' },
    });
    if (planning) {
      await userRepo.update({ id: planning.id }, { role: UserRole.USER });
      console.log('✅ planning 계정 역할 업데이트: planning@syu.ac.kr → USER');
    }

    console.log('\n========================================');
    console.log('🎉 RBAC 테스트 계정 생성 완료');
    console.log('========================================');
    console.log('');
    console.log('📋 테스트 계정 목록:');
    console.log('');
    console.log('1️⃣  ADMIN (관리자):');
    console.log('   - admin@syu.ac.kr / admin1234!');
    console.log('   - admin2@syu.ac.kr / admin22');
    console.log('');
    console.log('2️⃣  USER (안건 작성자):');
    console.log('   - user@syu.ac.kr / user1234!');
    console.log('   - planning@syu.ac.kr / test1234!');
    console.log('');
    console.log('3️⃣  COMMITTEE_MEMBER (위원):');
    console.log('   - member@syu.ac.kr / member1234!');
    console.log('');
    console.log('========================================');
  } catch (error) {
    console.error('❌ RBAC Seed 실행 오류:', error);
    throw error;
  } finally {
    await dataSource.destroy();
  }
}

seedRBAC();
