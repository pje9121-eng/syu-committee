import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../common/enums';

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

async function seed() {
  try {
    await dataSource.initialize();
    console.log('데이터베이스 연결 성공');

    // 1. 부서 생성
    const departmentRepo = dataSource.getRepository('DepartmentEntity');
    const departments = [
      { name: '기획처', emailAlias: 'planning', isActive: true },
      { name: 'IR센터', emailAlias: 'ir', isActive: true },
      { name: '예산팀', emailAlias: 'budget', isActive: true },
      { name: '총무처', emailAlias: 'general', isActive: true },
      { name: '대학혁신지원사업단', emailAlias: 'innovation', isActive: true },
      { name: '교무처', emailAlias: 'academic', isActive: true },
      { name: '학생처', emailAlias: 'student', isActive: true },
      { name: '입학처', emailAlias: 'admission', isActive: true },
    ];

    for (const dept of departments) {
      const existing = await departmentRepo.findOne({ where: { name: dept.name } });
      if (!existing) {
        await departmentRepo.save(dept);
        console.log(`부서 생성: ${dept.name}`);
      }
    }

    // 2. 위원회 생성
    const committeeRepo = dataSource.getRepository('CommitteeEntity');
    const committees = [
      { name: '규정심의위원회', description: '대학 규정 심의 및 의결', isActive: true },
      { name: '예산심의위원회', description: '대학 예산 심의 및 의결', isActive: true },
      { name: '인사위원회', description: '교직원 인사 관련 심의', isActive: true },
      { name: '교무위원회', description: '교육과정 및 학사 관련 심의', isActive: true },
      { name: '학생복지위원회', description: '학생 복지 관련 심의', isActive: true },
    ];

    for (const comm of committees) {
      const existing = await committeeRepo.findOne({ where: { name: comm.name } });
      if (!existing) {
        await committeeRepo.save(comm);
        console.log(`위원회 생성: ${comm.name}`);
      }
    }

    // 3. 관리자 계정 생성
    const userRepo = dataSource.getRepository('UserEntity');
    const adminEmail = 'admin@syu.ac.kr';
    const existingAdmin = await userRepo.findOne({ where: { email: adminEmail } });

    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash('admin1234!', salt);
      
      await userRepo.save({
        email: adminEmail,
        name: '시스템관리자',
        role: UserRole.ADMIN,
        passwordHash,
      });
      console.log('관리자 계정 생성: admin@syu.ac.kr / admin1234!');
    } else {
      console.log('관리자 계정이 이미 존재합니다.');
    }

    // 4. 테스트 부서 담당자 계정 생성
    const planningDept = await departmentRepo.findOne({ where: { name: '기획처' } });
    if (planningDept) {
      const testEmail = 'planning@syu.ac.kr';
      const existingUser = await userRepo.findOne({ where: { email: testEmail } });
      
      if (!existingUser) {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash('test1234!', salt);
        
        await userRepo.save({
          email: testEmail,
          name: '기획처담당자',
          role: UserRole.USER,
          passwordHash,
          department: planningDept,
        });
        console.log('테스트 계정 생성: planning@syu.ac.kr / test1234!');
      }
    }

    console.log('\n=== 시드 데이터 생성 완료 ===');
    console.log('관리자 로그인: admin@syu.ac.kr / admin1234!');
    console.log('테스트 계정: planning@syu.ac.kr / test1234!');

  } catch (error) {
    console.error('시드 실행 오류:', error);
  } finally {
    await dataSource.destroy();
  }
}

seed();



