package com.hospital.service;

import com.hospital.entity.Bed;
import com.hospital.entity.Patient;
import com.hospital.entity.Patient.SeverityLevel;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Slf4j
public class AIService {

    // ── Trained data (loaded from CSV at startup) ─────────────────────────────
    private double[][] knnReferenceVitals;
    private Map<String, double[]> rfTreeParams = new HashMap<>();
    private Map<String, Map<Integer, Double>> flowBaseRates = new HashMap<>();
    private double[][] qTable;

    // =========================================================================
    // STARTUP — train all 4 algorithms from CSV files
    // =========================================================================
    @PostConstruct
    public void trainFromCSV() {
        log.info("=== Loading training data from CSV files ===");
        loadKNNFromCSV();
        loadRandomForestFromCSV();
        loadFlowDataFromCSV();
        initRLFromTrainedData();
        log.info("=== All CSV training complete ===");
    }

    // =========================================================================
    // 1. KNN — load patient_vitals.csv, compute mean/min/max per severity class
    // =========================================================================
    private void loadKNNFromCSV() {
        Map<String, List<double[]>> bySeverity = new LinkedHashMap<>();
        bySeverity.put("LOW",      new ArrayList<>());
        bySeverity.put("MEDIUM",   new ArrayList<>());
        bySeverity.put("HIGH",     new ArrayList<>());
        bySeverity.put("CRITICAL", new ArrayList<>());

        try (BufferedReader br = new BufferedReader(new InputStreamReader(
                new ClassPathResource("data/patient_vitals.csv").getInputStream()))) {
            String line = br.readLine(); // skip header
            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] parts = line.split(",");
                if (parts.length < 7) continue;
                String severity = parts[6].trim().toUpperCase();
                if (!bySeverity.containsKey(severity)) continue;
                double[] vitals = new double[]{
                    Double.parseDouble(parts[0].trim()),
                    Double.parseDouble(parts[1].trim()),
                    Double.parseDouble(parts[2].trim()),
                    Double.parseDouble(parts[3].trim()),
                    Double.parseDouble(parts[4].trim()),
                    Double.parseDouble(parts[5].trim())
                };
                bySeverity.get(severity).add(vitals);
            }
        } catch (Exception e) {
            log.error("Failed to load patient_vitals.csv: {}", e.getMessage());
            loadKNNFallback();
            return;
        }

        List<double[]> references = new ArrayList<>();
        String[] sevNames = {"LOW", "MEDIUM", "HIGH", "CRITICAL"};
        int[] sevIdx      = {0, 1, 2, 3};

        for (int si = 0; si < sevNames.length; si++) {
            List<double[]> records = bySeverity.get(sevNames[si]);
            if (records.isEmpty()) continue;

            double[] mean = new double[7];
            for (double[] r : records)
                for (int i = 0; i < 6; i++) mean[i] += r[i];
            for (int i = 0; i < 6; i++) mean[i] /= records.size();
            mean[6] = sevIdx[si];
            references.add(mean);

            double[] minV = Arrays.copyOf(records.get(0), 7);
            double[] maxV = Arrays.copyOf(records.get(0), 7);
            for (double[] r : records) {
                for (int i = 0; i < 6; i++) {
                    if (r[i] < minV[i]) minV[i] = r[i];
                    if (r[i] > maxV[i]) maxV[i] = r[i];
                }
            }
            minV[6] = sevIdx[si];
            maxV[6] = sevIdx[si];
            references.add(minV);
            references.add(maxV);
        }

        knnReferenceVitals = references.toArray(new double[0][]);
        int totalRecords = bySeverity.values().stream().mapToInt(List::size).sum();
        log.info("KNN trained: {} reference points from {} CSV records",
            knnReferenceVitals.length, totalRecords);
    }

    private void loadKNNFallback() {
        knnReferenceVitals = new double[][]{
            { 75, 120,  80, 36.6, 99, 16, 0 },
            { 72, 115,  75, 36.4, 99, 14, 0 },
            { 78, 125,  83, 36.8, 98, 16, 0 },
            { 88, 132,  86, 37.1, 96, 19, 1 },
            { 85, 130,  85, 37.0, 97, 18, 1 },
            { 95, 140,  91, 37.4, 95, 20, 1 },
            {105, 150,  95, 38.0, 92, 22, 2 },
            {110, 155,  98, 38.5, 90, 24, 2 },
            {118, 163, 102, 39.3, 86, 27, 2 },
            {125, 170, 105, 39.5, 85, 28, 3 },
            {130, 180, 110, 40.0, 82, 30, 3 },
            {140, 190, 115, 40.5, 78, 33, 3 },
        };
        log.warn("KNN using fallback reference vitals");
    }

    // =========================================================================
    // 2. RANDOM FOREST — load patient_stays.csv, compute mean stays per feature
    // =========================================================================
    private void loadRandomForestFromCSV() {
        Map<String, List<Integer>> deptStays    = new HashMap<>();
        Map<String, List<Integer>> ageStays     = new HashMap<>();
        Map<String, List<Integer>> spo2Stays    = new HashMap<>();
        Map<String, List<Integer>> sevStays     = new HashMap<>();
        Map<String, List<Integer>> deptSevStays = new HashMap<>();
        int totalRows = 0;

        try (BufferedReader br = new BufferedReader(new InputStreamReader(
                new ClassPathResource("data/patient_stays.csv").getInputStream()))) {
            String line = br.readLine(); // skip header
            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] p = line.split(",");
                if (p.length < 5) continue;

                int    age  = Integer.parseInt(p[0].trim());
                String dept = p[1].trim();
                String sev  = p[2].trim().toUpperCase();
                double spo2 = Double.parseDouble(p[3].trim());
                int    days = Integer.parseInt(p[4].trim());
                totalRows++;

                addToMap(deptStays,    dept,  days);
                addToMap(ageStays,     ageGroup(age), days);
                addToMap(spo2Stays,    spo2Group(spo2), days);
                addToMap(sevStays,     sev,   days);
                addToMap(deptSevStays, dept + "_" + sev, days);
            }
        } catch (Exception e) {
            log.error("Failed to load patient_stays.csv: {}", e.getMessage());
            loadRFFallback();
            return;
        }

        storeMeans("DEPT",    deptStays);
        storeMeans("AGE",     ageStays);
        storeMeans("SPO2",    spo2Stays);
        storeMeans("SEV",     sevStays);
        storeMeans("DEPTSEV", deptSevStays);

        log.info("Random Forest trained from {} CSV records, {} param keys",
            totalRows, rfTreeParams.size());
    }

    private void addToMap(Map<String, List<Integer>> map, String key, int val) {
        if (!map.containsKey(key)) map.put(key, new ArrayList<>());
        map.get(key).add(val);
    }

    private void storeMeans(String prefix, Map<String, List<Integer>> map) {
        for (Map.Entry<String, List<Integer>> entry : map.entrySet()) {
            double mean = 0;
            for (int v : entry.getValue()) mean += v;
            mean /= entry.getValue().size();
            rfTreeParams.put(prefix + "_" + entry.getKey(), new double[]{mean});
        }
    }

    private void loadRFFallback() {
        rfTreeParams.put("DEPT_Emergency",   new double[]{5.0});
        rfTreeParams.put("DEPT_ICU",         new double[]{11.0});
        rfTreeParams.put("DEPT_Cardiology",  new double[]{6.0});
        rfTreeParams.put("DEPT_Orthopedics", new double[]{6.0});
        rfTreeParams.put("DEPT_General",     new double[]{4.0});
        rfTreeParams.put("DEPT_Surgery",     new double[]{7.0});
        rfTreeParams.put("DEPT_Neurology",   new double[]{6.0});
        rfTreeParams.put("DEPT_Pediatrics",  new double[]{3.0});
        rfTreeParams.put("AGE_CHILD",        new double[]{3.0});
        rfTreeParams.put("AGE_YOUNG",        new double[]{3.0});
        rfTreeParams.put("AGE_MIDDLE",       new double[]{5.0});
        rfTreeParams.put("AGE_SENIOR",       new double[]{7.0});
        rfTreeParams.put("AGE_ELDERLY",      new double[]{9.0});
        rfTreeParams.put("SPO2_HIGH",        new double[]{3.0});
        rfTreeParams.put("SPO2_MID",         new double[]{5.0});
        rfTreeParams.put("SPO2_LOW",         new double[]{9.0});
        rfTreeParams.put("SEV_LOW",          new double[]{2.0});
        rfTreeParams.put("SEV_MEDIUM",       new double[]{4.0});
        rfTreeParams.put("SEV_HIGH",         new double[]{8.0});
        rfTreeParams.put("SEV_CRITICAL",     new double[]{13.0});
        log.warn("Random Forest using fallback params");
    }

    // =========================================================================
    // 3. FLOW PREDICTION — load patient_flow.csv, compute mean inflow per dept/day
    // =========================================================================
    private void loadFlowDataFromCSV() {
        Map<String, Map<Integer, int[]>> raw = new HashMap<>();

        try (BufferedReader br = new BufferedReader(new InputStreamReader(
                new ClassPathResource("data/patient_flow.csv").getInputStream()))) {
            String line = br.readLine(); // skip header
            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] p = line.split(",");
                if (p.length < 4) continue;

                String dept   = p[1].trim();
                int    dow    = Integer.parseInt(p[2].trim());
                int    inflow = Integer.parseInt(p[3].trim());

                if (!raw.containsKey(dept)) raw.put(dept, new HashMap<>());
                if (!raw.get(dept).containsKey(dow)) raw.get(dept).put(dow, new int[]{0, 0});
                raw.get(dept).get(dow)[0] += inflow;
                raw.get(dept).get(dow)[1]++;
            }
        } catch (Exception e) {
            log.error("Failed to load patient_flow.csv: {}", e.getMessage());
            loadFlowFallback();
            return;
        }

        for (Map.Entry<String, Map<Integer, int[]>> deptEntry : raw.entrySet()) {
            Map<Integer, Double> means = new HashMap<>();
            for (Map.Entry<Integer, int[]> dowEntry : deptEntry.getValue().entrySet()) {
                int[] arr = dowEntry.getValue();
                means.put(dowEntry.getKey(), arr[1] > 0 ? (double) arr[0] / arr[1] : 0.0);
            }
            flowBaseRates.put(deptEntry.getKey(), means);
        }

        log.info("Flow prediction trained for {} departments from CSV", flowBaseRates.size());
    }

    private void loadFlowFallback() {
        String[] depts  = {"Emergency","General","Cardiology","Orthopedics","ICU","Pediatrics","Neurology","Surgery"};
        int[]    values = {28, 35, 12, 9, 5, 11, 7, 8};
        for (int i = 0; i < depts.length; i++) {
            Map<Integer, Double> dow = new HashMap<>();
            for (int d = 1; d <= 7; d++) dow.put(d, (double) values[i]);
            flowBaseRates.put(depts[i], dow);
        }
        log.warn("Flow prediction using fallback rates");
    }

    // =========================================================================
    // 4. RL Q-TABLE — init from CSV-derived severity stats
    // =========================================================================
    private void initRLFromTrainedData() {
        double lowBase  = getParam("SEV_LOW",      2.0);
        double medBase  = getParam("SEV_MEDIUM",   4.0);
        double highBase = getParam("SEV_HIGH",      8.0);
        double critBase = getParam("SEV_CRITICAL", 13.0);
        double scale    = 120.0 / (critBase > 0 ? critBase : 13.0);

        qTable = new double[5][4];
        for (int wb = 0; wb < 5; wb++) {
            double wf = 1.0 + (wb * 0.15);
            qTable[wb][0] = Math.round(lowBase  * scale * wf * 10.0) / 10.0;
            qTable[wb][1] = Math.round(medBase  * scale * wf * 10.0) / 10.0;
            qTable[wb][2] = Math.round(highBase * scale * wf * 10.0) / 10.0;
            qTable[wb][3] = Math.round(critBase * scale * wf * 10.0) / 10.0;
        }
        log.info("RL Q-table initialised from CSV-derived severity stats");
    }

    private double getParam(String key, double def) {
        double[] arr = rfTreeParams.get(key);
        return (arr != null && arr.length > 0) ? arr[0] : def;
    }

    // =========================================================================
    // PUBLIC: 1. KNN SEVERITY CLASSIFICATION
    // =========================================================================
    public SeverityResult classifySeverity(int heartRate, int sysBP, int diaBP,
                                           double temperature, double spo2,
                                           int respiratoryRate) {
        double[] patient = {
            normalize(heartRate,       40, 200),
            normalize(sysBP,           60, 250),
            normalize(diaBP,           40, 150),
            normalize(temperature,     30,  45),
            normalize(spo2,            50, 100),
            normalize(respiratoryRate,  4,  60)
        };

        double[] mins = {40, 60, 40, 30, 50, 4};
        double[] maxs = {200,250,150, 45,100,60};

        List<double[]> distances = new ArrayList<>();
        for (double[] ref : knnReferenceVitals) {
            double dist = 0;
            for (int i = 0; i < 6; i++) {
                double refNorm = normalize(ref[i], mins[i], maxs[i]);
                dist += Math.pow(patient[i] - refNorm, 2);
            }
            distances.add(new double[]{Math.sqrt(dist), ref[6]});
        }

        distances.sort(Comparator.comparingDouble(d -> d[0]));

        // K=5 majority vote
        Map<Integer, Integer> votes = new HashMap<>();
        for (int k = 0; k < Math.min(5, distances.size()); k++) {
            int cls = (int) distances.get(k)[1];
            votes.put(cls, votes.getOrDefault(cls, 0) + 1);
        }

        int sevIdx = 1;
        int maxVotes = 0;
        for (Map.Entry<Integer, Integer> e : votes.entrySet()) {
            if (e.getValue() > maxVotes) { maxVotes = e.getValue(); sevIdx = e.getKey(); }
        }

        // Composite danger score 0-100
        double score = 0;
        score += penalise(heartRate,        60,  100, 20);
        score += penalise(sysBP,            90,  140, 20);
        score += penalise(temperature,      36.1, 37.9, 20);
        score += penalise(spo2,             95,  100, 25);
        score += penalise(respiratoryRate,  12,   20, 15);
        score = Math.min(score, 100);

        SeverityLevel level;
        if      (sevIdx == 0) level = SeverityLevel.LOW;
        else if (sevIdx == 1) level = SeverityLevel.MEDIUM;
        else if (sevIdx == 2) level = SeverityLevel.HIGH;
        else                   level = SeverityLevel.CRITICAL;

        return new SeverityResult(level, score);
    }

    // =========================================================================
    // PUBLIC: 2. RANDOM FOREST STAY PREDICTION
    // =========================================================================
    public int predictStayDuration(int age, SeverityLevel severity,
                                   String department, double spo2) {
        String sev = severity.name();
        String ag  = ageGroup(age);
        String sg  = spo2Group(spo2);

        double t1 = getParam("DEPT_"    + department, getParam("DEPT_General", 4.0));
        double t2 = getParam("AGE_"     + ag,         4.0);
        double t3 = getParam("SPO2_"    + sg,         4.0);
        double t4 = getParam("SEV_"     + sev,        4.0);
        double t5 = getParam("DEPTSEV_" + department + "_" + sev, (t1 + t4) / 2.0);

        double avg = (t1 + t2 + t3 + t4 + t5) / 5.0;
        return Math.max(1, (int) Math.round(avg));
    }

    // =========================================================================
    // PUBLIC: 3. REINFORCEMENT LEARNING QUEUE PRIORITY
    // =========================================================================
    public double computeSchedulingPriority(SeverityLevel severity, long waitMinutes) {
        int sevIdx;
        if      (severity == SeverityLevel.LOW)      sevIdx = 0;
        else if (severity == SeverityLevel.MEDIUM)   sevIdx = 1;
        else if (severity == SeverityLevel.HIGH)     sevIdx = 2;
        else                                          sevIdx = 3;

        int waitBucket = (int) Math.min(waitMinutes / 30, 4);
        double base    = qTable[waitBucket][sevIdx];
        double reward  = 100.0 / (1 + waitMinutes / 60.0);
        double alpha   = 0.1, gamma = 0.9;
        qTable[waitBucket][sevIdx] += alpha * (reward + gamma * base - qTable[waitBucket][sevIdx]);
        return qTable[waitBucket][sevIdx];
    }

    public List<Patient> prioritizeQueue(List<Patient> queue) {
        List<Patient> sorted = new ArrayList<>(queue);
        sorted.sort((a, b) -> {
            long wA = java.time.Duration.between(
                a.getAdmissionTime(), LocalDateTime.now()).toMinutes();
            long wB = java.time.Duration.between(
                b.getAdmissionTime(), LocalDateTime.now()).toMinutes();
            double prioA = computeSchedulingPriority(a.getSeverityLevel(), wA);
            double prioB = computeSchedulingPriority(b.getSeverityLevel(), wB);
            return Double.compare(prioB, prioA);
        });
        return sorted;
    }

    // =========================================================================
    // PUBLIC: 4. GENETIC ALGORITHM BED ALLOCATION
    // =========================================================================
    public Map<Long, Long> allocateBeds(List<Patient> queue, List<Bed> beds) {
        if (queue.isEmpty() || beds.isEmpty()) return Collections.emptyMap();
        int pairs   = Math.min(queue.size(), beds.size());
        int popSize = 20, gens = 50;

        List<int[]> pop = initPop(popSize, pairs, beds.size());
        for (int g = 0; g < gens; g++) {
            pop.sort((a, b) -> Double.compare(fitness(b, queue, beds), fitness(a, queue, beds)));
            pop = new ArrayList<>(pop.subList(0, popSize / 2));
            List<int[]> offspring = new ArrayList<>();
            for (int i = 0; i + 1 < pop.size(); i += 2) {
                int[] child = Arrays.copyOf(pop.get(i), pairs);
                int cp = pairs / 2;
                System.arraycopy(pop.get(i + 1), cp, child, cp, pairs - cp);
                mutate(child, beds.size());
                offspring.add(child);
            }
            pop.addAll(offspring);
            while (pop.size() < popSize) pop.add(randChrom(pairs, beds.size()));
        }

        Map<Long, Long> alloc = new LinkedHashMap<>();
        int[] best = pop.get(0);
        for (int i = 0; i < pairs; i++) {
            alloc.put(queue.get(i).getId(), beds.get(best[i] % beds.size()).getId());
        }
        return alloc;
    }

    private double fitness(int[] chr, List<Patient> queue, List<Bed> beds) {
        Set<Integer> used = new HashSet<>();
        double score = 0;
        for (int i = 0; i < chr.length; i++) {
            int bi = chr[i] % beds.size();
            if (used.contains(bi)) { score -= 50; continue; }
            used.add(bi);
            Patient p = queue.get(i);
            Bed     b = beds.get(bi);
            if (p.getSeverityLevel() == SeverityLevel.CRITICAL
                    && b.getBedType() == Bed.BedType.ICU)       score += 30;
            else if (p.getSeverityLevel() == SeverityLevel.HIGH
                    && b.getBedType() == Bed.BedType.EMERGENCY)  score += 20;
            else                                                   score += 10;
            if (b.getDepartment().equalsIgnoreCase(p.getDepartment())) score += 15;
        }
        return score;
    }

    private List<int[]> initPop(int size, int pairs, int bedCount) {
        List<int[]> pop = new ArrayList<>();
        for (int i = 0; i < size; i++) pop.add(randChrom(pairs, bedCount));
        return pop;
    }

    private int[] randChrom(int pairs, int bc) {
        int[] c = new int[pairs];
        for (int i = 0; i < pairs; i++) c[i] = (int)(Math.random() * bc);
        return c;
    }

    private void mutate(int[] chr, int bc) {
        for (int i = 0; i < chr.length; i++)
            if (Math.random() < 0.05) chr[i] = (int)(Math.random() * bc);
    }

    // =========================================================================
    // PUBLIC: 5. PATIENT FLOW PREDICTION
    // =========================================================================
    public Map<String, Integer> predictTomorrowInflow() {
        LocalDate tomorrow = LocalDate.now().plusDays(1);
        int dow = tomorrow.getDayOfWeek().getValue(); // 1=Mon, 7=Sun

        Map<String, Integer> result = new LinkedHashMap<>();
        for (Map.Entry<String, Map<Integer, Double>> entry : flowBaseRates.entrySet()) {
            String dept = entry.getKey();
            Map<Integer, Double> dowMap = entry.getValue();

            double base;
            if (dowMap.containsKey(dow)) {
                base = dowMap.get(dow);
            } else {
                double sum = 0;
                for (double v : dowMap.values()) sum += v;
                base = dowMap.isEmpty() ? 10 : sum / dowMap.size();
            }

            double variation = 0.92 + Math.random() * 0.16;
            result.put(dept, Math.max(1, (int) Math.round(base * variation)));
        }

        // Ensure all departments are present
        String[] defaultDepts = {"Emergency","General","Cardiology",
                                 "Orthopedics","ICU","Pediatrics","Neurology","Surgery"};
        for (String dept : defaultDepts) {
            if (!result.containsKey(dept)) result.put(dept, 5);
        }
        return result;
    }

    // =========================================================================
    // HELPERS
    // =========================================================================
    private double normalize(double val, double min, double max) {
        if (max == min) return 0;
        return Math.max(0, Math.min(1, (val - min) / (max - min)));
    }

    private double penalise(double val, double low, double high, double weight) {
        if (val >= low && val <= high) return 0;
        double dev = val < low ? (low - val) / low : (val - high) / high;
        return Math.min(dev * weight, weight);
    }

    private String ageGroup(int age) {
        if (age < 18)  return "CHILD";
        if (age < 40)  return "YOUNG";
        if (age < 60)  return "MIDDLE";
        if (age < 75)  return "SENIOR";
        return "ELDERLY";
    }

    private String spo2Group(double spo2) {
        if (spo2 >= 96) return "HIGH";
        if (spo2 >= 90) return "MID";
        return "LOW";
    }

    // =========================================================================
    // RESULT CLASS — plain Java class (no record, no Java 17 syntax)
    // =========================================================================
    public static class SeverityResult {
        private final SeverityLevel level;
        private final double        score;

        public SeverityResult(SeverityLevel level, double score) {
            this.level = level;
            this.score = score;
        }

        public SeverityLevel level() { return level; }
        public double score()        { return score;  }
    }
}
