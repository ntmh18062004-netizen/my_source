# Token test API thật — TaiSanApi (chỉ dùng local, KHÔNG commit)

> File này bị `.gitignore` chặn (`.claude/skills/wf-code-context/*.local.md`) vì chứa bearer
> token thật. Không copy nội dung file này sang bất kỳ file nào được git track (SKILL.md,
> CLAUDE.md, context.md...).

- **Base URL dev:** `https://taisanapi.vtax.id.vn` (khớp `VITE_TAISAN_API_BASE_URL` /
  fallback trong `ApiConfig.ts` → `getTaisanApiBaseUrl()`)
- **Password:** `0966881862a@`
- **User:** `0966881862` (role `admin`)

## Bearer token

```
Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJuYW1laWQiOiI2YTllNmY4ZTEwNDQxZDEwMDkzNzRjYzYiLCJ1bmlxdWVfbmFtZSI6IjA5NjY4ODE4NjIiLCJlbWFpbCI6ImhvYW50bUBqZHgudm4iLCJGdWxsTmFtZSI6Ik5nw7QgVHLhuqduIE1pbmggSMOyYSIsIkRvbWFpbklkIjoiNjhlMzdmNGMxOTQ3ODEyNDA3NmEzMzdlIiwiTGFzdExvZ2luIjoiMjAyNi0wOS0xMSAwODo0Njo1NiIsImlhdCI6MTc4OTA5MTU1NSwiUG9ydGFsIjoiQnVzaW5lc3MiLCJVc2VyVHlwZSI6IkJ1c2luZXNzIiwiUGFydG5lclR5cGUiOiIwIiwiQXBwVHlwZSI6IlRhaVNhbiIsIklzT3duZXIiOiJGYWxzZSIsIkhhc093bmVyUGVybWlzc2lvbiI6IlRydWUiLCJhdWQiOlsiaHR0cHM6Ly9zc28udnRheC5pZC52biIsImh0dHBzOi8vd2ViYXBpLnZ0YXguaWQudm4iXSwibmJmIjoxNzg5MDkxNTU1LCJleHAiOjE3ODkwOTI0NTUsImlzcyI6Imh0dHBzOi8vc3NvLnZ0YXguaWQudm4ifQ.wCN4jYPum_XWmsRWKZZojUCmYehemgR0agv-1SdPN6Y
```

## Cách dùng — test API thật ngoài trình duyệt (curl)

```bash
curl -s "https://taisanapi.vtax.id.vn/api/taisan/v1/assets?page=1&pageSize=3" \
  -H "Authorization: Bearer <token ở trên>" \
  -H "Accept: application/json"
```

Dùng để đối chiếu response thật với `types/{X}.types.api.ts` khi làm STEP 2/STEP 7 của
`SKILL.md` (skill `wf-code-context`) — KHÔNG paste token vào code, commit message, hay bất kỳ
file nào ngoài file `.local.md` này.
