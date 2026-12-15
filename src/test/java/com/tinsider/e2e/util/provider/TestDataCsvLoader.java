package com.tinsider.e2e.util.provider;

import com.univocity.parsers.csv.CsvParserSettings;
import com.univocity.parsers.csv.CsvRoutines;

import com.tinsider.e2e.testdata.BaseTestData;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * @author tahanima
 * @since 05/18/2025
 */
public final class TestDataCsvLoader {

    private TestDataCsvLoader() {}

    public static <T extends BaseTestData> Object[] load(Class<T> clazz, String file, String id) {
        return readAndProcess(clazz, file, id).toArray();
    }

    public static <T extends BaseTestData> TestDataPair[] load(
            Class<T> clazz, String file1, String file2, String id) {

        List<T> dataSet1 = readAndProcess(clazz, file1, id);
        List<T> dataSet2 = readAndProcess(clazz, file2, id);

        if (dataSet1.size() != dataSet2.size()) {
            throw new IllegalArgumentException(
                    String.format(
                            "Data sets have mismatched sizes for id '%s'. File1 size: %d, File2 size: %d",
                            id, dataSet1.size(), dataSet2.size()));
        }

        int n = dataSet1.size();
        TestDataPair[] testDataPairs = new TestDataPair[n];

        for (int i = 0; i < n; i++) {
            TestDataPair pair = new TestDataPair();
            pair.setTestData1(dataSet1.get(i));
            pair.setTestData2(dataSet2.get(i));
            testDataPairs[i] = pair;
        }

        return testDataPairs;
    }

    private static CsvRoutines createRoutines() {
        final CsvParserSettings settings = new CsvParserSettings();

        settings.getFormat().setLineSeparator("\n");
        settings.trimValues(true);

        return new CsvRoutines(settings);
    }

    private static <T extends BaseTestData> List<T> readAndProcess(
            Class<T> clazz, String file, String id) {
        CsvRoutines routines = createRoutines();

        try (var reader =
                new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8)) {
            var testData = new ArrayList<T>();

            routines.iterate(clazz, reader)
                    .forEach(
                            e -> {
                                if (id != null && id.equals(e.getTestCaseId())) {
                                    testData.add(e);
                                }
                            });

            return testData;
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to read CSV test data from: " + file, e);
        }
    }
}
