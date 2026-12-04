import DCLogic from '../lib/dclogic.js';
export default class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { p: 0, chk: {}, open: 0, era: 4 };
    try { const d = JSON.parse(localStorage.getItem('delab-projects') || '{}'); if (d && typeof d === 'object') this.state.chk = d; } catch (e) {}
  }
  toggle(key) {
    const chk = Object.assign({}, this.state.chk); chk[key] = !chk[key];
    this.setState({ chk });
    try { localStorage.setItem('delab-projects', JSON.stringify(chk)); } catch (e) {}
  }
  renderVals() {
    const { p, chk, open, era } = this.state;
    const WHY = {
    P1: [
     ['Python collector in Docker', 'Cron script on a VM · Azure Functions · Data Factory copy activity',
      'A script on a server, scheduled by cron or SQL Server Agent. Each machine was configured by hand, so "it works on my machine" was common.',
      'Code is packaged in a container image: the same image runs on your laptop and in the cloud (Azure Container Apps, Kubernetes).',
      'The feed must be polled every 30 seconds by a small long-running process. Docker makes it reproducible and is asked for in most postings. Azure Functions would also work; a container teaches more.'],
     ['Azure Data Lake Storage (ADLS Gen2)', 'Load straight into SQL Server or Azure SQL · plain Blob Storage',
      'Data went through ETL straight into a relational warehouse. Raw files were often deleted after loading, so mistakes could not be replayed.',
      'Cheap object storage keeps every raw file forever. Storage is separate from compute, so many engines (Spark, SQL, Python) read the same files.',
      'Months of vehicle positions are billions of rows: cheap in compressed Parquet, expensive in a database. Keeping raw data lets you recompute after a bug (DDIA ch. 12). Azure is your primary target cloud.'],
     ['Lakehouse layers: bronze, silver, gold (Delta)', 'Classic warehouse only (Synapse dedicated pool, Snowflake) · plain Parquet folders',
      'Two separate worlds: warehouses were reliable but expensive and rigid; Hadoop-era data lakes were cheap but had no transactions and turned into "data swamps".',
      'The lakehouse: open file formats on object storage plus a transaction log (Delta Lake, Apache Iceberg). You get ACID writes, MERGE, schema enforcement and time travel on cheap storage.',
      'MERGE makes deduplication of the feed safe and repeatable. One copy of the data serves Spark jobs, dbt models and the dashboard. Databricks and Microsoft Fabric are built on this pattern.'],
     ['PySpark on Databricks', 'pandas · SQL Server + SSIS · Hadoop MapReduce / Hive',
      'Hadoop MapReduce jobs wrote every step to disk and were slow and verbose; otherwise ETL ran on one big server that had to be scaled up.',
      'Spark processes data in memory across a cluster, with DataFrame and SQL APIs in Python. Managed platforms (Databricks, Fabric, Synapse) start clusters on demand.',
      'Honest answer for interviews: one day of feed data fits in pandas or DuckDB. You use Spark because months of history will not, because it handles skew and joins at scale, and because most postings require it.'],
     ['dbt for transformations', 'Stored procedures · SSIS packages · views',
      'Business logic lived in stored procedures and ETL tool screens: hard to version, test, review or document.',
      'ELT: load raw data first, then transform it with SQL inside the platform. dbt adds Git, tests, documentation, lineage and modular models on top of plain SQL.',
      'You already write strong SQL. dbt turns that skill into engineering practice, and it runs on Databricks with the dbt-databricks adapter.'],
     ['Airflow for orchestration', 'cron · SQL Server Agent · Azure Data Factory · Dagster / Prefect',
      'Jobs chained by clock time ("load at 2:00, transform at 3:00 and hope the load finished"). Failures were found the next morning.',
      'Pipelines as code (DAGs) with explicit dependencies, retries, backfills, alerts and a UI showing every run.',
      'Airflow is the most widely used orchestrator. Data Factory is Azure\'s visual alternative: knowing why you would pick one or the other is a good interview answer.'],
     ['Streamlit dashboard', 'Power BI · Tableau',
      'Reports were built by a BI team on top of the warehouse, often refreshed nightly.',
      'BI tools connect to the lakehouse directly; data apps built in Python (Streamlit, Dash) are common for public or custom views.',
      'Recruiters can open a Streamlit link without an account. Power BI fits P2, closer to how Québec companies report internally.'],
     ['GitHub Actions for CI', 'Manual deployments · Azure DevOps',
      'Code was copied to servers by hand and tested in production.',
      'Every pull request runs linting, unit tests and dbt tests automatically; deployments are scripted.',
      'Free for public repos, visible on GitHub, and it proves engineering habits to anyone reading your repo.']
    ],
    P2: [
     ['Change data capture with Debezium', 'Nightly full extracts · incremental loads on updated_at · triggers',
      'Nightly dumps of whole tables (data a day old, heavy load on the source) or queries on an updated_at column, which miss deletes and depend on the application setting the timestamp.',
      'Log-based CDC reads the database transaction log and streams every insert, update and delete, in commit order, with little load on the source.',
      'It captures deletes and ordering, and it is near real-time. Debezium\'s SQL Server connector reads the tables produced by SQL Server\'s built-in CDC feature, which you can relate to your current job.'],
     ['Kafka (Redpanda locally)', 'RabbitMQ · Azure Event Hubs · direct database-to-database copies',
      'Point-to-point integrations: every consumer queried the source database, and classic message queues deleted messages once read.',
      'A durable, partitioned, replayable log that many consumers read independently, each at its own pace.',
      'You can replay changes after a bug and keep per-key ordering. Redpanda speaks the Kafka API and is light to run locally; in Azure, Event Hubs offers a Kafka-compatible endpoint.'],
     ['Spark Structured Streaming', 'Apache Flink · Kafka Streams · micro-batches scheduled every 5 minutes',
      'Separate batch and streaming systems (the lambda architecture), with the same logic written twice.',
      'One engine for batch and streaming, with checkpoints and exactly-once writes into Delta tables.',
      'It reuses your P1 Spark skills. Flink offers lower latency but is more complex to run; know the trade-off for interviews.'],
     ['Delta Lake MERGE and SCD2', 'Overwrite full tables · SQL Server warehouse with stored procedures',
      'Warehouses applied changes with MERGE inside stored procedures; data lakes could not update files and had to rewrite whole partitions.',
      'Delta and Iceberg support MERGE, deletes and history directly on lake files.',
      'You apply CDC upserts and deletes safely, and keep the history of changing customer attributes with SCD type 2.'],
     ['Star schema', 'One big wide table · querying normalized source tables directly',
      'Dimensional modeling (Kimball) has been the warehouse standard since the 1990s.',
      'Still the standard for the gold layer and for semantic models in Power BI; wide tables are used for some dashboards.',
      'Analysts and BI tools expect facts and dimensions, and modeling questions come up in almost every interview.'],
     ['Docker Compose', 'Installing every service by hand',
      'Each developer installed databases and brokers manually, with different versions.',
      'One file describes all services; one command starts the whole stack.',
      'Five services (SQL Server, Kafka, Debezium, Spark, BI) start the same way on any machine, including a reviewer\'s.']
    ],
    P3: [
     ['AWS S3', 'Staying on Azure only',
      'Companies ran their own Hadoop clusters (HDFS) to store large data.',
      'Object storage (S3, ADLS, GCS) is the default foundation of data lakes in every cloud.',
      'Many Canadian postings ask for AWS. The concepts map directly (ADLS ↔ S3, Azure RBAC ↔ IAM), and two clouds show you learn platforms, not just one tool.'],
     ['Python with Boto3', 'AWS CLI shell scripts · manual uploads in the console',
      'Files were moved with FTP and shell scripts.',
      'Cloud SDKs make storage and services programmable from Python, with retries and pagination built in.',
      'Testable Python code instead of clicks: the same habits as the P1 collector.'],
     ['Terraform', 'Clicking in the AWS console · CloudFormation (AWS only) · Bicep (Azure only)',
      'Servers were configured by hand or through tickets, and no two environments were identical.',
      'Infrastructure as code: resources are declared in files, reviewed in pull requests and recreated identically.',
      'Terraform works on AWS and Azure, so the skill transfers between your projects and employers.'],
     ['DuckDB (or a Snowflake trial)', 'Amazon Redshift · PostgreSQL',
      'Analytical SQL needed a database server or a cluster.',
      'In-process columnar engines (DuckDB) query Parquet files on a laptop or in S3; cloud warehouses serve whole teams.',
      'DuckDB is free with no time limit. A Snowflake trial gives warehouse experience if you want it for postings that ask for Snowflake.'],
     ['Data quality tests', 'Users report wrong numbers',
      'Errors were found by the people reading the reports.',
      'Tests run inside the pipeline (dbt tests, Great Expectations) and block bad data before it is published; observability tools watch freshness and volume.',
      'It proves you think about correctness end to end (DDIA ch. 12), which interviewers value highly.']
    ]};
    const ERAS = [
     ['1990s–2000s', 'On-premises warehouses and ETL tools', 'Oracle, SQL Server, Teradata; ETL tools like Informatica and SSIS; Kimball star schemas; nightly batch loads.', 'Expensive hardware, scale up only, rigid schemas, data a day old.', 'Your current job uses much of this stack. It is still everywhere, which is why your SQL experience counts.'],
     ['about 2006–2015', 'Hadoop and the first data lakes', 'HDFS on clusters of cheap servers, MapReduce jobs, Hive for SQL on files.', 'Hard to operate, slow disk-based jobs, no transactions: lakes became "swamps".', 'You will rarely run Hadoop today, but its ideas (partitioning, batch jobs, files on cheap storage) are DDIA chapter 10.'],
     ['about 2012–2018', 'Spark and Kafka', 'Spark replaced MapReduce with in-memory processing; Kafka made logs the backbone of streaming.', 'Clusters were still hard to manage before managed cloud services.', 'P1 uses Spark, P2 uses Kafka: both remain core requirements.'],
     ['about 2015–2020', 'Cloud warehouses and ELT', 'Redshift, BigQuery and Snowflake separated storage from compute; dbt made SQL transformations version-controlled and tested.', 'Data copied into proprietary warehouse formats; costs grow with usage.', 'dbt in P1 and P3, and the ELT mindset everywhere.'],
     ['2020s', 'Lakehouse and pipelines as code', 'Delta Lake and Iceberg add transactions to lake files; Databricks and Fabric unify batch, streaming and BI; orchestration, infrastructure and data quality all live in code.', 'More tools to integrate, and costs to watch.', 'This is what you are hired for in 2027. All three projects are built this way.']
    ];

    const P = [
      { code: 'P1', color: '#4F46E5', tint: '#EEF2FF', name: 'Montréal Transit Reliability', when: 'Dec 8 → Jan 31', role: 'Guided: we build it together, I explain every file', cost: 'Cost: about $0–20 CAD a month on Azure',
        summary: 'Collect the STM bus and metro real-time feed every 30 seconds, land it in an Azure data lake, clean it with PySpark, model it with dbt, and publish a public dashboard of delays per line: median and p95, by hour, with data freshness monitoring.',
        flow: [['STM GTFS-realtime', 'Protobuf, every 30 s'], ['Collector', 'Python · Docker · Container Apps'], ['Bronze', 'ADLS Gen2, raw, append-only'], ['Silver', 'PySpark / Databricks: dedupe, event time'], ['Gold', 'dbt marts: p50 / p95 delay'], ['Dashboard', 'Streamlit, public link'], ['Ops', 'Airflow · GitHub Actions · alerts']],
        hire: ['Shows a complete pipeline you own end to end, which is the first thing hiring managers look for.', 'Uses Azure, Spark, dbt and Airflow together: the stack in most Montréal and remote-Canada postings.', 'Real, messy data (duplicates, late events, schema changes) gives you true stories instead of tutorial examples.', 'A live public dashboard recruiters can click in 10 seconds, linked from your resume and LinkedIn.'],
        say: ['"The feed delivers at least once, so I made loads idempotent with a MERGE on trip, stop and timestamp."', '"I defined the SLA as p95 freshness under 5 minutes and alert when it breaks."', '"Late bus events are windowed by event time with a watermark, not by arrival time."'],
        skills: ['Python', 'SQL', 'PySpark', 'Azure ADLS', 'Databricks', 'dbt', 'Airflow', 'Docker', 'GitHub Actions', 'Monitoring'],
        ddia: ['Ch. 1: percentiles and SLAs', 'Ch. 3: Parquet and column storage', 'Ch. 4: Protobuf schema evolution', 'Ch. 8: timeouts, retries, clocks', 'Ch. 10–11: idempotent batches, event time', 'Ch. 12: immutable raw data, verification'],
        deliver: ['Public GitHub repo with a README: problem, architecture diagram, design decisions, how to run', 'Tests (pytest, dbt tests) running in CI on every pull request', 'Live dashboard link', 'A short LinkedIn post explaining one problem you solved'],
        setup: [['Get an STM API key', 'Create an account on the STM developer portal and request access to the GTFS-realtime feeds. Keep the key private: it goes in a .env file, never in Git.'],
                ['Create the GitHub repo', 'Public repo, for example montreal-transit-reliability. Send me the name so I can attach it to our session.'],
                ['Create an Azure account and a budget alert', 'Sign up for a free account, then create a monthly budget (for example $20 CAD) with an email alert the same day.'],
                ['Install the tools', 'Git, Python 3.11+, Docker Desktop, VS Code and the Azure CLI. Turn on WSL2 in Windows; most data tools run better there.'],
                ['Approve folder access', 'In the Claude desktop app, approve access to your repos folder so I can work directly on your PC.'],
                ['Choose your weekly hours', 'Tell me how many hours a week you can give. 8–10 hours keeps the timeline above.']] },
      { code: 'P2', color: '#0891B2', tint: '#ECFEFF', name: 'SQL Server → Lakehouse with CDC', when: 'Feb 1 → Feb 28', role: 'You lead: you write the first draft, I review', cost: 'Cost: $0, runs locally in Docker',
        summary: 'Turn your SQL Server strength into a data engineering story. A synthetic retail database in SQL Server streams every insert, update and delete through change data capture into Kafka, then Spark applies the changes to Delta tables: upserts, deletes, and history for changing dimensions, ending in a star schema.',
        flow: [['SQL Server', 'Docker · synthetic orders data'], ['CDC', 'Debezium reads the transaction log'], ['Kafka', 'Redpanda in Docker'], ['Spark Streaming', 'MERGE upserts and deletes'], ['Delta Lake', 'bronze → silver, SCD2 dimension'], ['Star schema', 'facts and dimensions'], ['BI', 'Power BI or Streamlit']],
        hire: ['Bridges your current job to the new one: "I already know the source systems; now I move their data reliably."', 'CDC is how most companies replicate operational databases into the lakehouse today.', 'Covers streaming, ordering per key and exactly-once effects: topics that separate junior from intermediate candidates.', 'Dimensional modeling with SCD2 shows you can design tables analysts actually use.'],
        say: ['"I captured deletes too, which timestamp-based incremental loads miss."', '"Changes for the same customer stay in one Kafka partition, so they are applied in order."', '"A crash between write and commit is safe because every write is a MERGE on the primary key."'],
        skills: ['SQL Server', 'CDC (Debezium)', 'Kafka', 'Spark Structured Streaming', 'Delta Lake', 'Data modeling', 'SCD2', 'Docker'],
        ddia: ['Ch. 3: star schemas', 'Ch. 5: replication logs', 'Ch. 7: transactions and atomic writes', 'Ch. 9: ordering per key', 'Ch. 11: change data capture, exactly-once'],
        deliver: ['Repo with a docker-compose file that starts the whole stack with one command', 'A data generator script with realistic inserts, updates and deletes', 'A diagram of the CDC flow plus the star schema', 'A README section: "How this compares to timestamp-based loads"'],
        setup: [['Run SQL Server Developer edition in Docker', 'It is free for development. You accept Microsoft\'s licence yourself when you pull the image.'],
                ['Give Docker enough memory', 'In Docker Desktop settings, allow at least 8 GB RAM; SQL Server, Kafka and Spark together are heavy.'],
                ['Use synthetic data only', 'Never use Renaud-Bray data, schemas or code, even anonymized. Confirm this before starting so the repo can stay public.'],
                ['Choose the BI tool', 'Power BI Desktop is free on Windows and common in Québec job postings; Streamlit gives a public link. Pick one.']] },
      { code: 'P3', color: '#D97706', tint: '#FFFBEB', name: 'BIXI Bike-Share Analytics on AWS', when: 'Mar 1 → Mar 20', role: 'Alone: you build it, I only review the result', cost: 'Cost: $0–5 USD on the AWS free tier',
        summary: 'A batch pipeline on a second cloud. Download BIXI\'s public monthly trip data with Python and Boto3, store it partitioned in S3, orchestrate monthly loads with Airflow, model it with dbt, check quality with tests, and create the AWS resources with Terraform.',
        flow: [['BIXI open data', 'monthly trip files'], ['Ingest', 'Python + Boto3'], ['S3', 'raw/, partitioned by month'], ['Airflow', 'monthly runs, backfills'], ['dbt', 'DuckDB or Snowflake trial'], ['Quality', 'dbt tests, row-count checks'], ['Terraform', 'S3 buckets, IAM roles']],
        hire: ['Many Canadian postings ask for AWS; this shows you can work on two clouds.', 'Infrastructure as code (Terraform) and least-privilege IAM show production habits.', 'Built alone in three weeks: proof you can work independently, which you can say honestly in interviews.', 'Backfills and data quality are daily work for a data engineer; this project shows both.'],
        say: ['"Each month is its own partition, so a backfill is just re-running those months."', '"The pipeline\'s IAM role can only write to one bucket prefix."', '"Data tests block the publish step when a month has missing stations or negative durations."'],
        skills: ['Python', 'Boto3', 'AWS S3', 'IAM', 'Terraform', 'Airflow', 'dbt', 'Data quality'],
        ddia: ['Ch. 3: column storage', 'Ch. 6: partitioning', 'Ch. 10: batch outputs and backfills', 'Ch. 12: trust, but verify'],
        deliver: ['Repo with Terraform, Airflow DAG, dbt project and tests', 'A data quality report for each monthly load', 'A short write-up comparing this AWS design with the Azure one in P1'],
        setup: [['Create an AWS account and protect it', 'Turn on MFA for the root user, create an admin user for daily work, and set a budget alert (for example $5).'],
                ['Check BIXI\'s open data terms', 'Read the licence on BIXI\'s open data page and add the required credit to your README.'],
                ['Pick DuckDB or a Snowflake trial', 'DuckDB is free with no time limit. A Snowflake trial is time-limited: start it only the week you need it.'],
                ['Install Terraform', 'Install it on your PC (or in WSL) and connect it to your AWS account with the AWS CLI.']] }
    ];
    const cur = P[p];
    const phases = [['Now → Dec 7', 'Setup', 'Accounts, tools, repo'], ['Dec 8 → Jan 31', 'P1 Transit', 'Guided'], ['Feb', 'P2 CDC lakehouse', 'You lead, I review'], ['Mar 1 → 20', 'P3 BIXI on AWS', 'Alone'], ['From January', 'Job search', 'In parallel']].map(([when, what, how], i) => {
      const c = ['#374151', '#4F46E5', '#0891B2', '#D97706', '#059669'][i];
      return { when, what, how, style: 'padding: 12px 14px; border-radius: 12px; color: #FFFFFF; background: ' + c };
    });
    const count = (x, k) => x.setup.filter((_, i) => chk[k + '.' + i]).length;
    const tabs = P.map((x, i) => ({
      code: x.code, name: x.name, when: x.when, done: String(count(x, x.code)), total: String(x.setup.length), sel: i === p ? 'true' : 'false',
      pick: () => this.setState({ p: i, open: 0 }),
      style: 'min-height: 64px; padding: 10px 16px; border-radius: 12px; text-align: left; flex: 1 1 220px; border: 2px solid ' + x.color + '; color: ' + (i === p ? '#FFFFFF' : '#111827') + '; background: ' + (i === p ? x.color : '#FFFFFF')
    }));
    const box = (on, c) => 'flex: none; width: 24px; height: 24px; border-radius: 7px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; color: #FFFFFF; border: 2px solid ' + c + '; background: ' + (on ? c : 'transparent');
    const done = count(cur, cur.code);
    const setup = cur.setup.map(([title, how], i) => {
      const key = cur.code + '.' + i, on = !!chk[key];
      return { title, how, on: on ? 'true' : 'false', mark: on ? '✓' : '', toggle: () => this.toggle(key), box: box(on, cur.color),
        style: 'display: flex; gap: 12px; align-items: flex-start; width: 100%; min-height: 52px; padding: 10px 12px; border-radius: 10px; border: 1px solid ' + (on ? cur.color : '#E5E7EB') + '; background: ' + (on ? cur.tint : '#FFFFFF') + '; color: #111827; opacity: ' + (on ? '0.8' : '1') };
    });
    const flow = cur.flow.map(([name, tech], i) => ({ name, tech,
      arrowStyle: i === 0 ? 'display: none' : 'color: ' + cur.color + '; font-weight: 700; font-size: 18px',
      style: 'padding: 8px 12px; border-radius: 10px; min-width: 120px; max-width: 200px; border: 2px solid ' + cur.color + '; background: ' + (i === 0 || i === cur.flow.length - 1 ? cur.color : cur.tint) + '; color: ' + (i === 0 || i === cur.flow.length - 1 ? '#FFFFFF' : '#111827') }));
    const J = [['Rewrite your resume as a data engineer', 'Lead with projects, then translate your SQL Server work into data engineering terms (ETL, data quality, monitoring, performance tuning).'],
               ['Update LinkedIn', 'Headline toward data engineering, the transit dashboard link in Featured, and open-to-work settings.'],
               ['List 20 target companies', 'Montréal and remote-Canada teams that hire data engineers; note the stack each one uses.'],
               ['Ask for two references', 'Colleagues who can speak about your SQL and reliability work.'],
               ['Practise interviews out loud', 'Use the Interview drill and the tutor\'s mock interview; practise in French too if you apply in Québec.']];
    const jobs = J.map(([title, how], i) => {
      const key = 'J.' + i, on = !!chk[key];
      return { title, how, on: on ? 'true' : 'false', mark: on ? '✓' : '', toggle: () => this.toggle(key), box: box(on, '#10B981'),
        style: 'display: flex; gap: 12px; align-items: flex-start; width: 100%; min-height: 52px; padding: 10px 12px; border-radius: 10px; border: 1px solid #374151; background: ' + (on ? '#064E3B' : '#1F2937') + '; color: #FFFFFF' };
    });
    const M = [['SQL', '●', '●', '●'], ['Python', '●', '○', '●'], ['Spark / PySpark', '●', '●', ''], ['Azure', '●', '', ''], ['AWS S3 + Boto3', '', '', '●'], ['Databricks', '●', '○', ''], ['dbt', '●', '', '●'], ['Airflow', '●', '', '●'], ['Kafka / streaming', '○', '●', ''], ['Docker', '●', '●', '○'], ['CI/CD (GitHub Actions)', '●', '○', '○'], ['Terraform', '', '', '●'], ['Data modeling (star, SCD2)', '○', '●', '○'], ['Data quality and monitoring', '●', '○', '●']];
    const matrix = M.map(([skill, a, b, c]) => ({ skill, a, b, c }));
    const why = WHY[cur.code].map(([tool, alt, before, now, wy], i) => {
      const o = open === i;
      return { tool, alt, before, now, why: wy, isOpen: o, open: o ? 'true' : 'false', sign: o ? '−' : '+',
        toggle: () => this.setState({ open: o ? -1 : i }),
        card: 'border-radius: 12px; border: 1px solid ' + (o ? cur.color : '#E5E7EB') + '; background: #FFFFFF; overflow: hidden',
        head: 'display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 10px 14px; border: 0; color: ' + (o ? '#FFFFFF' : '#111827') + '; background: ' + (o ? cur.color : cur.tint) };
    });
    const EC = ['#6B7280', '#B45309', '#DB2777', '#0284C7', '#4F46E5'], ET = ['#F3F4F6', '#FFFBEB', '#FDF2F8', '#E0F2FE', '#EEF2FF'];
    const eras = ERAS.map(([when, name], i) => ({ when, name, sel: i === era ? 'true' : 'false', pick: () => this.setState({ era: i }),
      style: 'flex: 1 0 170px; min-height: 64px; padding: 10px 14px; border: 0; text-align: left; color: ' + (i === era ? '#FFFFFF' : '#111827') + '; background: ' + (i === era ? EC[i] : ET[i]) + '; border-radius: ' + (i === 0 ? '12px 0 0 12px' : (i === ERAS.length - 1 ? '0 12px 12px 0' : '0')) + '; border-right: 2px solid #FFFFFF' }));
    const E = ERAS[era];
    return {
      why, eras, era: { what: E[2], problem: E[3], you: E[4], color: EC[era], tint: ET[era] },
      phases, tabs, setup, flow, jobs, matrix,
      p: { name: cur.name, summary: cur.summary, when: cur.when, role: cur.role, cost: cur.cost, color: cur.color, hire: cur.hire, say: cur.say, skills: cur.skills, ddia: cur.ddia, deliver: cur.deliver,
        done: String(done), total: String(cur.setup.length), pct: String(Math.round(done / cur.setup.length * 100)),
        chip: 'padding: 6px 10px; border-radius: 999px; font-weight: 600; background: ' + cur.tint + '; color: ' + cur.color + '; border: 1px solid ' + cur.color,
        skillChip: 'padding: 5px 10px; border-radius: 999px; font-size: 13px; font-weight: 600; background: ' + cur.tint + '; color: #111827; border: 1px solid ' + cur.color }
    };
  }
}
