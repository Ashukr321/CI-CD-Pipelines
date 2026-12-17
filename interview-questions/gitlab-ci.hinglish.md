[English](gitlab-ci.md) | **Hinglish** | [हिंदी](gitlab-ci.hi.md)

# GitLab CI Interview Questions (Hinglish)

Scenario-based questions aur unke answers, basic se advanced tak. Pehle [GitLab CI guide](../gitlab-ci/README.hinglish.md) padh lo.

> Limits aur prices GitLab docs se hain, **December 2026** me check kiye gaye.

---

## Basic

<details>
<summary>

### Q1. `build` job `dist/` banata hai, par `deploy` job ko wo nahi milta. Kyun?

</summary>

**Answer:** Har job **repo ki nayi copy** se start hota hai, to bani hui files chali jaati hain. Folder ko **artifact** bana kar save karo. Baad wale stages ke jobs pehle ke stages ke artifacts **apne aap** download kar lete hain.

```yaml
build:
  stage: build
  script:
    - npm ci
    - npm run build
  artifacts:
    paths: [dist/]
    expire_in: 3 days

deploy:
  stage: deploy
  script:
    - ls dist/   # already here
```

</details>

<details>
<summary>

### Q2. `coverage/` report rakhni hai, aur `npm ci` bhi fast karna hai. Artifacts ya cache?

</summary>

**Answer:** `coverage/` **artifact** hai: ek result jo dekhna hai ya doosre job ko dena hai. `.npm/` folder **cache** hai: ye sirf time bachata hai, aur khaali ho tab bhi job chalna chahiye.

Cache key me `package-lock.json` use karo, taaki cache tabhi badle jab packages badlein.

</details>

<details>
<summary>

### Q3. `$SSH_PRIVATE_KEY` `main` pe chalta hai, par feature branch pe khaali hai. Kyun?

</summary>

**Answer:** Variable **protected** hai, to use sirf **protected branches aur tags** ki pipelines padh sakti hain. Production key ke liye ye sahi hai, isliye protection mat hatao. Deploy job sirf `main` pe chalao, aur test environments ke liye alag variable banao.

</details>

<details>
<summary>

### Q4. Open merge request wali branch pe har push se do pipelines chalti hain. Kaise theek karoge?

</summary>

**Answer:** Ek **branch pipeline** hai aur doosri **merge request pipeline**. `workflow:rules` se branch pipeline skip karo jab merge request open ho:

```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS
      when: never
    - if: $CI_COMMIT_BRANCH
```

</details>

---

## Intermediate

<details>
<summary>

### Q5. `lint` 1 minute leta hai aur `test` 10, dono ek hi stage me. `build` ko sirf `lint` chahiye, par wo dono ka wait karta hai. Kya karoge?

</summary>

**Answer:** Default me stage tabhi start hota hai jab pichla **poora** stage pass ho jaaye. `needs` se job apni list wale jobs khatam hote hi start ho jaata hai:

```yaml
build:
  stage: build
  needs: [lint]
  script: npm run build
```

Do cheezein badalti hain: `build` ab **sirf `needs` wale jobs** ke artifacts download karta hai, aur `test` baad me fail ho tab bhi `build` chal sakta hai. `deploy` ko `test` ka wait karne do.

</details>

<details>
<summary>

### Q6. Cache `main` pe chalta hai, par feature branches pe jobs aksar khaali cache se start hote hain. Kyun?

</summary>

**Answer:** Ye teen cheezein check karo:
1. **Protected aur unprotected branches cache share nahi karti**, ye default hai.
2. **Cache key** me branch ka naam hai, to har branch ka alag cache banta hai. `key: files: [package-lock.json]` use karo.
3. Jobs **alag runners** pe chalte hain. Har runner apna cache rakhta hai, jab tak distributed caching set na ho, jaise S3 pe.

Protected wala split rehne do. Ye feature branch ko `main` ke cache me galat files daalne se rokta hai.

</details>

<details>
<summary>

### Q7. Aapne manual deploy job add kiya, aur ab pipeline "blocked" rehti hai. Kyun?

</summary>

**Answer:** **`rules` ke andar** `when: manual` ka default `allow_failure: false` hota hai, to pipeline click ka wait karti hai. `rules` ke bahar default `true` hai, aur pipeline wait nahi karti.

Job optional hai to khud set karo:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual
      allow_failure: true   # optional job, does not block
```

Agar baad ke stages ko approval ka wait karna hi chahiye, to blocking sahi hai.

</details>

<details>
<summary>

### Q8. `docker build` `Cannot connect to the Docker daemon` se fail hota hai. Kya check karoge?

</summary>

**Answer:**
1. Job me `docker:dind` **service** hai? `docker` image me sirf client hota hai.
2. `DOCKER_TLS_CERTDIR: "/certs"` set hai?
3. Apne runner pe **privileged mode** on hai? Docker-in-Docker ko ye chahiye. GitLab ke hosted Linux runners me ye pehle se hai.

Privileged mode job aur host ke beech ki deewar kamzor karta hai. Ye manzoor nahi to **rootless BuildKit** ya **Buildah** se build karo, inhe Docker daemon nahi chahiye.

</details>

<details>
<summary>

### Q9. Ek private project din me 20 pipelines chalata hai. Har ek me 4 minute ke 5 jobs hain. Kya Free plan kaafi hai?

</summary>

**Answer:** **Nahi.** 20 × 5 × 4 = **400 minute roz**, aur Free plan **mahine** me 400 compute minutes deta hai. Pehle hi din khatam. Parallel jobs se fayda nahi, kyunki har job ke minutes gine jaate hain. Medium Linux runner **double** ginta hai.

- `rules:changes` se jobs tabhi chalao jab unki files badlein.
- `interruptible: true` lagao, taaki naya push purani pipeline cancel kar de.
- Cache use karo.
- Apna runner use karo. Uske jobs compute minutes nahi lete.

</details>

---

## Advanced

<details>
<summary>

### Q10. Do merge requests ek minute ke gap me merge hue, aur production pe purana version reh gaya. Kyun, aur kaise rokoge?

</summary>

**Answer:** Dono pipelines ne ek saath deploy kiya, aur purani wali baad me khatam hui. Deploy job ko **resource group** me daalo, taaki ek time pe ek hi chale:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  resource_group: production
```

Sirf isse order theek nahi hota, kyunki default mode `unordered` hai. API se process mode `oldest_first` karo, taaki sabse naya version aakhir me deploy ho. Project ki CI/CD settings me **Prevent outdated deployment jobs** bhi on rakho.

</details>

<details>
<summary>

### Q11. Security team bolti hai: CI/CD variables me long-lived AWS keys nahi. Deploy kaise karoge?

</summary>

**Answer:** **OIDC** use karo. GitLab job ko ek signed, short-lived token deta hai, aur AWS uske badle temporary credentials deta hai:

```yaml
deploy:
  id_tokens:
    AWS_TOKEN:
      aud: https://gitlab.com
  script:
    - >
      aws sts assume-role-with-web-identity
      --role-arn "$ROLE_ARN"
      --role-session-name "gitlab-$CI_PIPELINE_ID"
      --web-identity-token "$AWS_TOKEN"
```

Sabse zaruri role ki **trust policy** hai. `sub` claim ko ek project aur branch tak limit karo, jaise `project_path:mygroup/myproject:ref_type:branch:ref:main`. Agar ye poore group pe trust kare, to group ka koi bhi project deploy kar sakta hai.

</details>

<details>
<summary>

### Q12. Ek monorepo me 8 services hain aur ek bada `.gitlab-ci.yml`. Chhote change pe bhi sab chalta hai. Kaise redesign karoge?

</summary>

**Answer:** **Parent-child pipelines** use karo. Har service ki apni file hoti hai, aur parent sirf badli hui services start karta hai:

```yaml
api:
  trigger:
    include: services/api/.gitlab-ci.yml
    strategy: mirror
  rules:
    - changes: [services/api/**/*]
```

- `strategy: mirror` child ka result parent me dikhata hai. Iske bina child fail ho tab bhi parent pass ho sakta hai.
- Common jobs ek file me rakho aur `include` aur `extends` se reuse karo.
- Shared code badle to use karne wali **saari** services chalao.

</details>

---

## Quick Revision

| Topic | Yaad rakho |
|---|---|
| Free plan | Mahine me 400 compute minutes |
| Artifacts | GitLab.com pe default 30 din, latest wale zyada rehte hain |
| Job timeout | Default 60 minute |
| Protected variable | Sirf protected branches aur tags pe |
| `needs` | Jaldi start karta hai, aur artifacts limit karta hai |
| `rules` me `when: manual` | Default me pipeline block karta hai |
| `resource_group` | Ek time pe ek deploy |
| Child pipeline | `strategy: mirror` (`depend` ab recommended nahi) |
