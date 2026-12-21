
-- =====================================================
-- EDUNEX SCHOOL MANAGEMENT SAAS
-- DATABASE FOUNDATION
-- PostgreSQL / Supabase
-- =====================================================

BEGIN;

-- 1. CREATE SCHEMAS
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS academics;
CREATE SCHEMA IF NOT EXISTS people;
CREATE SCHEMA IF NOT EXISTS operations;
CREATE SCHEMA IF NOT EXISTS finance;
CREATE SCHEMA IF NOT EXISTS assessment;
CREATE SCHEMA IF NOT EXISTS platform;
CREATE SCHEMA IF NOT EXISTS private;

-- 2. CORE: SCHOOLS
CREATE TABLE core.schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    email TEXT,
    phone TEXT,
    address TEXT,
    logo_url TEXT,
    status TEXT NOT NULL DEFAULT 'trial'
        CHECK (status IN ('trial','active','suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. IDENTITY: PROFILES
CREATE TABLE identity.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT,
    phone TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. IDENTITY: MEMBERSHIPS
CREATE TABLE identity.school_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    user_id UUID NOT NULL REFERENCES identity.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active','inactive','pending')),
    joined_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE (school_id,user_id),
    UNIQUE (school_id,id)
);

-- 5. IDENTITY: RBAC
CREATE TABLE identity.roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES core.schools(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (school_id,name),
    UNIQUE (school_id,id)
);

CREATE TABLE identity.permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    permission_key TEXT NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE identity.role_permissions (
    role_id UUID NOT NULL REFERENCES identity.roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES identity.permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id,permission_id)
);

CREATE TABLE identity.membership_roles (
    membership_id UUID NOT NULL,
    school_id UUID NOT NULL,
    role_id UUID NOT NULL,
    PRIMARY KEY (membership_id,role_id),
    FOREIGN KEY (school_id,membership_id)
        REFERENCES identity.school_memberships(school_id,id),
    FOREIGN KEY (school_id,role_id)
        REFERENCES identity.roles(school_id,id)
);

-- 6. CORE: SETTINGS
CREATE TABLE core.school_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL UNIQUE REFERENCES core.schools(id) ON DELETE CASCADE,
    timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    currency TEXT NOT NULL DEFAULT 'BDT',
    settings JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- 7. ACADEMICS
CREATE TABLE academics.academic_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    name TEXT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT false,
    CHECK (end_date >= start_date),
    UNIQUE (school_id,id)
);

CREATE TABLE academics.classes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    name TEXT NOT NULL,
    numeric_level SMALLINT,
    UNIQUE (school_id,id),
    UNIQUE (school_id,name)
);

CREATE TABLE academics.sections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    class_id UUID NOT NULL,
    name TEXT NOT NULL,
    UNIQUE (school_id,id),
    UNIQUE (school_id,class_id,name),
    FOREIGN KEY (school_id,class_id)
        REFERENCES academics.classes(school_id,id)
);

CREATE TABLE academics.subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    name TEXT NOT NULL,
    code TEXT,
    UNIQUE (school_id,id),
    UNIQUE (school_id,code)
);

CREATE TABLE academics.class_subjects (
    school_id UUID NOT NULL,
    class_id UUID NOT NULL,
    subject_id UUID NOT NULL,
    PRIMARY KEY (school_id,class_id,subject_id),
    FOREIGN KEY (school_id,class_id)
        REFERENCES academics.classes(school_id,id),
    FOREIGN KEY (school_id,subject_id)
        REFERENCES academics.subjects(school_id,id)
);

-- 8. PEOPLE
CREATE TABLE people.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    student_code TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT,
    date_of_birth DATE,
    gender TEXT,
    admission_date DATE,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (school_id,id),
    UNIQUE (school_id,student_code)
);

CREATE TABLE people.guardians (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    occupation TEXT,
    UNIQUE (school_id,id)
);

CREATE TABLE people.student_guardians (
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    guardian_id UUID NOT NULL,
    relationship TEXT,
    is_primary BOOLEAN DEFAULT false,
    PRIMARY KEY (school_id,student_id,guardian_id),
    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),
    FOREIGN KEY (school_id,guardian_id)
        REFERENCES people.guardians(school_id,id)
);

CREATE TABLE people.student_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    session_id UUID NOT NULL,
    class_id UUID NOT NULL,
    section_id UUID NOT NULL,
    roll_number TEXT,
    enrollment_status TEXT DEFAULT 'active',
    enrolled_at TIMESTAMPTZ DEFAULT now(),

    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),

    FOREIGN KEY (school_id,session_id)
        REFERENCES academics.academic_sessions(school_id,id),

    FOREIGN KEY (school_id,class_id)
        REFERENCES academics.classes(school_id,id),

    FOREIGN KEY (school_id,section_id)
        REFERENCES academics.sections(school_id,id),

    UNIQUE (school_id,id)
);

CREATE UNIQUE INDEX one_active_enrollment_per_student
ON people.student_enrollments(school_id,student_id)
WHERE enrollment_status = 'active';

-- 9. STAFF
CREATE TABLE people.staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    user_id UUID REFERENCES identity.profiles(id),
    employee_code TEXT NOT NULL,
    full_name TEXT NOT NULL,
    designation TEXT,
    phone TEXT,
    joining_date DATE,
    status TEXT DEFAULT 'active',
    UNIQUE (school_id,id),
    UNIQUE (school_id,employee_code)
);

-- 10. OPERATIONS
CREATE TABLE operations.attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    session_id UUID NOT NULL,
    attendance_date DATE NOT NULL,
    status TEXT NOT NULL
        CHECK (status IN ('present','absent','late','leave')),
    created_at TIMESTAMPTZ DEFAULT now(),

    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),

    FOREIGN KEY (school_id,session_id)
        REFERENCES academics.academic_sessions(school_id,id),

    UNIQUE (school_id,student_id,attendance_date)
);

-- 11. FINANCE
CREATE TABLE finance.fee_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    name TEXT NOT NULL,
    UNIQUE (school_id,id),
    UNIQUE (school_id,name)
);

CREATE TABLE finance.fee_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    fee_category_id UUID NOT NULL,
    class_id UUID NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    FOREIGN KEY (school_id,fee_category_id)
        REFERENCES finance.fee_categories(school_id,id),
    FOREIGN KEY (school_id,class_id)
        REFERENCES academics.classes(school_id,id),
    UNIQUE (school_id,id)
);

CREATE TABLE finance.fee_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    invoice_number TEXT NOT NULL,
    invoice_date DATE DEFAULT CURRENT_DATE,
    due_date DATE,
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'unpaid',
    created_at TIMESTAMPTZ DEFAULT now(),

    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),

    UNIQUE (school_id,id),
    UNIQUE (school_id,invoice_number)
);

CREATE TABLE finance.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    invoice_id UUID NOT NULL,
    description TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    FOREIGN KEY (school_id,invoice_id)
        REFERENCES finance.fee_invoices(school_id,id)
);

CREATE TABLE finance.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    student_id UUID NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_date TIMESTAMPTZ DEFAULT now(),
    payment_method TEXT,
    transaction_reference TEXT,
    status TEXT DEFAULT 'completed',
    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),
    UNIQUE (school_id,id)
);

CREATE TABLE finance.payment_allocations (
    school_id UUID NOT NULL,
    payment_id UUID NOT NULL,
    invoice_id UUID NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    PRIMARY KEY (school_id,payment_id,invoice_id),
    FOREIGN KEY (school_id,payment_id)
        REFERENCES finance.payments(school_id,id),
    FOREIGN KEY (school_id,invoice_id)
        REFERENCES finance.fee_invoices(school_id,id)
);

CREATE TABLE finance.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    description TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    expense_date DATE DEFAULT CURRENT_DATE
);

-- 12. ASSESSMENT
CREATE TABLE assessment.exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    session_id UUID NOT NULL,
    name TEXT NOT NULL,
    exam_date DATE,
    FOREIGN KEY (school_id,session_id)
        REFERENCES academics.academic_sessions(school_id,id),
    UNIQUE (school_id,id)
);

CREATE TABLE assessment.exam_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    exam_id UUID NOT NULL,
    subject_id UUID NOT NULL,
    total_marks NUMERIC(8,2) NOT NULL,
    pass_marks NUMERIC(8,2) NOT NULL,
    FOREIGN KEY (school_id,exam_id)
        REFERENCES assessment.exams(school_id,id),
    FOREIGN KEY (school_id,subject_id)
        REFERENCES academics.subjects(school_id,id),
    UNIQUE (school_id,id)
);

CREATE TABLE assessment.marks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL,
    exam_subject_id UUID NOT NULL,
    student_id UUID NOT NULL,
    obtained_marks NUMERIC(8,2) NOT NULL,
    FOREIGN KEY (school_id,exam_subject_id)
        REFERENCES assessment.exam_subjects(school_id,id),
    FOREIGN KEY (school_id,student_id)
        REFERENCES people.students(school_id,id),
    UNIQUE (school_id,exam_subject_id,student_id)
);

-- 13. PLATFORM
CREATE TABLE platform.subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    price NUMERIC(12,2) NOT NULL DEFAULT 0,
    billing_cycle TEXT NOT NULL DEFAULT 'monthly',
    features JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE platform.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    plan_id UUID NOT NULL REFERENCES platform.subscription_plans(id),
    status TEXT DEFAULT 'trial',
    started_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ
);

CREATE TABLE platform.billing_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID NOT NULL REFERENCES core.schools(id),
    subscription_id UUID REFERENCES platform.subscriptions(id),
    amount NUMERIC(12,2) NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE platform.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id UUID REFERENCES core.schools(id),
    actor_id UUID,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 14. INDEXES
CREATE INDEX idx_memberships_user
ON identity.school_memberships(user_id,status);

CREATE INDEX idx_students_school
ON people.students(school_id);

CREATE INDEX idx_enrollments_student
ON people.student_enrollments(school_id,student_id);

CREATE INDEX idx_attendance_date
ON operations.attendance_records(school_id,attendance_date);

CREATE INDEX idx_invoice_student
ON finance.fee_invoices(school_id,student_id,status);

CREATE INDEX idx_marks_student
ON assessment.marks(school_id,student_id);

CREATE INDEX idx_audit_school_date
ON platform.audit_logs(school_id,created_at DESC);

COMMIT;
