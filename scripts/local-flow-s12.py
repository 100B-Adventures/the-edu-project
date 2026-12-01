#!/usr/bin/env python3
"""local-flow-walk.mjs 용 흐름 JSON(S12 교무실·수업노트)을 만든다. 계정은 실행 직전 env 에서 채워 scratch 에만 쓴다.
사용: python3 local-flow-s12.py <base_url> <출력.json>   env: S_ROOM(기본 759). 계정·비밀번호는 걷기 도구가 ${ENV} 로 실행 때 채운다"""
import json, os, sys, time

base, out = sys.argv[1], sys.argv[2]
room = os.environ.get("S_ROOM", "759")
proto = "/mnt/hdd/d-edu-wt/mvp-h-next/docs/design/prototypes/mvp-h-오독공-앱화면-v3.25.0-claude-opus-20261122-1713/screens/"
title = f"로컬시험 공지 {int(time.time())}"


def login(email, start=1):
    return [
        {"n": start, "screen": "pub.login", "goto": "/login"},
        {"n": start + 1, "screen": "pub.login", "fill": {"testid": "login-email-input", "value": email}},
        {"n": start + 2, "screen": "pub.login", "fill": {"testid": "login-password-input", "value": "${MVPH_PASSWORD}"}},
        {"n": start + 3, "screen": "pub.login", "click": {"role": "button", "name": "계속"}, "expect": {"url": "/dashboard"}},
    ]


def steps(email, rest):
    s = login(email)
    for i, step in enumerate(rest):
        step = dict(step)
        step["n"] = len(s) + 1
        s.append(step)
    return s


teacher, student = "${MVPH_TEACHER_EMAIL}", "${MVPH_STUDENT_EMAIL}"
R = f"/study-rooms/{room}"
flows = [
    {
        "flow_id": "T-ROOM",
        "steps": steps(teacher, [
            {"screen": "t.room", "goto": f"{R}/homework"},
            {"screen": "t.room", "click": {"role": "tab", "name": "공지"}, "expect": {"url": "/notice"}},
            {"screen": "t.room", "click": {"role": "tab", "name": "질문"}, "expect": {"url": "/qna"}},
            {"screen": "t.room", "click": {"role": "tab", "name": "강의"}, "expect": {"url": "/note"}},
            {"screen": "t.room", "goto": f"{R}/homework"},
            {"screen": "t.room", "click": {"role": "button", "name": "학생 초대하기"}},
            {"screen": "t.room", "click": {"testid": "room-preview-button"}, "expect": {"url": "/study-room-preview/"}},
            {"screen": "t.room", "click": {"role": "button", "name": "방 관리"}, "expect": {"text": "방 관리"}},
            {"screen": "t.room", "goto": f"{R}/note", "expect": {"role": "link", "name": "강의 영상 올리기"}},
            {"screen": "t.room", "goto": f"{R}/homework", "expect": {"role": "link", "name": "개념노트 과제 내기"}},
            {"screen": "t.room", "goto": f"{R}/notice"},
            {"screen": "t.room", "reload": True, "expect": {"role": "tab", "name": "공지"}},
        ]),
        "elements": [{"screen": "t.room", "url": f"{R}/homework", "prototype": proto + "t-room.html"}],
    },
    {
        "flow_id": "T-NOTICE-TEACHER",
        "steps": steps(teacher, [
            {"screen": "t.room", "goto": f"{R}/notice"},
            {"screen": "t.room", "click": {"testid": "notice-write-open"}, "expect": {"role": "button", "name": "공지 올리기"}},
            {"screen": "t.room", "fill": {"label": "공지 제목", "value": title}},
            {"screen": "t.room", "fill": {"label": "공지 내용", "value": "로컬 흐름 시험 글"}},
            {"screen": "t.room", "click": {"role": "button", "name": "공지 올리기"}, "expect": {"text": title}},
            {"screen": "t.room", "reload": True, "expect": {"text": title}},
        ]),
    },
    {
        "flow_id": "T-NOTICE-STUDENT",
        "steps": steps(student, [
            {"screen": "s.room", "goto": f"{R}/notice", "expect": {"text": title}},
            {"screen": "s.room", "reload": True, "expect": {"text": title}},
        ]),
    },
    {
        "flow_id": "T-LESSON",
        "steps": steps(teacher, [
            {"screen": "t.lesson", "goto": f"{R}/lesson", "expect": {"role": "button", "name": "카톡으로 공유"}},
            {"screen": "t.lesson", "click": {"role": "button", "name": "카톡으로 공유"}},
            {"screen": "t.lesson", "reload": True, "expect": {"role": "button", "name": "카톡으로 공유"}},
        ]),
        "elements": [{"screen": "t.lesson", "url": f"{R}/lesson", "prototype": proto + "t-lesson.html"}],
    },
    {
        "flow_id": "S-LESSON-DAY",
        "steps": steps(student, [
            {"screen": "s.lesson", "goto": f"{R}/lesson", "expect": {"testid": "lesson-day-row"}},
            {"screen": "s.lesson", "click": {"css": "[data-testid=lesson-day-row] button[aria-expanded]"}, "expect": {"role": "link", "name": "자세히"}},
            {"screen": "s.lesson", "click": {"testid": "lesson-share-student"}},
            {"screen": "s.lesson", "reload": True, "expect": {"testid": "lesson-day-row"}},
        ]),
    },
    {
        "flow_id": "T-STUDENT-DETAIL",
        "steps": steps(teacher, [
            {"screen": "t.students", "goto": "/dashboard/teacher"},
            {"screen": "t.students", "click": {"css": "a[href*='/dashboard/teacher/students/']"}, "expect": {"testid": "student-detail-page"}},
            {"screen": "t.tstudent", "click": {"role": "button", "name": "내일 같이 보자"}, "expect": {"text": "내일 같이 보자"}},
            {"screen": "t.tstudent", "click": {"testid": "student-detail-back"}, "expect": {"url": "/dashboard/teacher"}},
        ]),
    },
    {
        "flow_id": "S-FREE-ROOM",
        "steps": steps(student, [
            {"screen": "free.room", "goto": "/dashboard/student/room", "expect": {"testid": "free-room"}},
            {"screen": "free.room", "click": {"role": "link", "name": "58일 프로그램 보기"}, "expect": {"url": "/courses"}},
        ]),
    },
    {
        "flow_id": "T-NAV-STUDENT",
        "steps": steps(student, [
            {"screen": "shell", "goto": "/dashboard/student"},
            {"screen": "shell", "click": {"role": "link", "name": "스터디룸"}, "expect": {"url": "/lesson"}},
        ]),
    },
]
json.dump({"slice": "S12", "base_url": base, "goto_timeout_ms": 60000, "warmup": ["/", "/login", f"{R}/lesson"], "flows": flows}, open(out, "w"), ensure_ascii=False, indent=1)
